import { NextResponse } from 'next/server';
import { FieldValue } from 'firebase-admin/firestore';
import { adminAuth, adminDb } from '@/lib/firebase-admin';
import { isAllowedEmail } from '@/lib/allowlist';
import { ppPlanOf } from '@/lib/pp-plans';

export const runtime = 'nodejs';

const PLANS = ['base', 'lead', 'starter', 'gold', 'enterprise', 'trial', 'expired'];

/**
 * Muda o plano de um usuário e copia o plano para as empresas dele (businesses/{id}.ownerPlan / ownerLocked),
 * que é o que as páginas públicas do Proova AI leem (users/ é privado).
 * Espelha syncBusinessesPlan do app principal; a regra de bloqueio vale para o que este painel grava
 * (plano pago = liberado; qualquer outro = bloqueado; trial depende de trialEndsAt).
 */
export async function POST(req: Request) {
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  try {
    const decoded = await adminAuth().verifyIdToken(token);
    if (!isAllowedEmail((decoded.email || '').toLowerCase())) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
    const db = adminDb();
    if ((await db.doc(`users/${decoded.uid}`).get()).data()?.isAdmin !== true) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
    const body = await req.json().catch(() => null);
    const target = String(body?.uid || '');
    const plan = String(body?.plan || '');
    if (!target || target.includes('/') || !PLANS.includes(plan)) return NextResponse.json({ error: 'bad_request' }, { status: 400 });

    const ref = db.doc(`users/${target}`);
    await ref.update({ membershipStatus: plan, planUpdatedAt: FieldValue.serverTimestamp() });
    const u = (await ref.get()).data() || {};
    const trialMs = u.trialEndsAt?.toMillis?.();
    const locked = u.isAdmin === true ? false
      : plan === 'starter' || plan === 'gold' || plan === 'enterprise' ? false
      : plan === 'trial' ? !(trialMs && trialMs > Date.now())
      : true;
    const fields = { ownerPlan: ppPlanOf(plan), ownerLocked: locked };
    const mine = await db.collection('businesses').where('ownerUid', '==', target).get();
    const batch = db.batch();
    mine.docs.forEach((d) => batch.set(d.ref, fields, { merge: true }));
    await batch.commit();
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }
}
