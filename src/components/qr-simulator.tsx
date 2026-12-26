"use client";
import { useState } from "react";
import { actions, simulate, type Action } from "@/lib/qr-simulation";
import { labels, type Plan } from "@/lib/billing";
import { Button } from "@/components/ui/button";

const money = (amount: number) =>
  amount.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const demo = {
  source: "google",
  medium: "cpc",
  campaign: "teste-qr",
  landing: "/gerador-qr-code-google",
  qr: { generated: true, downloaded: true, downloadDay: "2025-01-01" },
};
const fields = "w-full rounded-xl border bg-background p-3 text-sm mt-1";
type Props = { accounts: { id: string; name: string; attribution: unknown }[] };

export function QrSimulator({ accounts }: Props) {
  const [id, select] = useState("");
  const [plan, choose] = useState<Plan>("starter");
  const [founder, promo] = useState(true);
  const [steps, setSteps] = useState<Action[]>([]);
  const selected = accounts.find((a) => a.id === id);
  const result = simulate(selected?.attribution ?? demo, plan, founder, steps);
  const { metrics } = result;
  const clear = () => {
    setSteps([]);
    select("");
    choose("starter");
    promo(true);
  };
  return (
    <details className="rounded-2xl border border-primary/30 bg-primary/5 p-4">
      <summary className="cursor-pointer font-bold text-sm">
        Simulador de conversões · teste local
      </summary>
      <p className="mt-3 text-xs text-muted-foreground">
        Comece com uma conta fictícia ou copie apenas a origem de um cadastro do
        período. A assinatura começa pendente. Nada é gravado, cobrado ou
        enviado a plataformas de anúncios. Recarregar limpa o teste.
      </p>
      <div className="my-4 grid sm:grid-cols-3 gap-3">
        <label className="text-xs font-medium">
          Origem do teste
          <select
            className={fields}
            disabled={!!steps.length}
            value={id}
            onChange={(e) => select(e.target.value)}
          >
            <option value="">Conta fictícia · Google Ads</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} · {a.id.slice(-6)}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs font-medium">
          Plano
          <select
            className={fields}
            disabled={!!steps.length}
            value={plan}
            onChange={(e) => choose(e.target.value as Plan)}
          >
            {Object.entries(labels).map(([key, name]) => (
              <option key={key} value={key}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs font-medium">
          Preço de exemplo
          <select
            className={fields}
            disabled={!!steps.length}
            value={founder ? "launch" : "regular"}
            onChange={(e) => promo(e.target.value === "launch")}
          >
            <option value="launch">Fundador</option>
            <option value="regular">Normal</option>
          </select>
        </label>
      </div>
      {id && !selected ? (
        <p>Cadastro fora do período. Limpe a simulação para recomeçar.</p>
      ) : (
        <>
          <p className="break-words text-sm">
            {metrics.accounts[0]?.channel} · {money(result.cents / 100)}
          </p>
          <div className="flex flex-wrap gap-2 my-4">
            {result.allowed.map((action) => (
              <Button
                type="button"
                key={action}
                variant={action === "purchase_approved" ? "default" : "outline"}
                onClick={() => setSteps([...steps, action])}
              >
                {actions[action]}
              </Button>
            ))}
          </div>
          <div
            role="status"
            className="rounded-xl bg-background p-4 text-sm space-y-2"
          >
            <strong>
              Simulação ·{" "}
              {
                {
                  pending: "Pendente",
                  active: "Ativa",
                  refunded: "Reembolsada",
                  canceled: "Cancelada",
                }[result.status]
              }
            </strong>
            <p>
              Cadastros {metrics.accounts.length} · Assinantes históricos{" "}
              {metrics.buyers} · Após download {metrics.afterDownload}
            </p>
            <p>
              Primeira compra bruta {money(metrics.gross)} · Total após estornos{" "}
              {money(result.balance)}
            </p>
            <p className="text-xs text-muted-foreground">
              Renovar soma uma cobrança. Cancelar mantém o valor já pago. O
              reembolso devolve só a última cobrança e preserva a conversão
              histórica.
            </p>
            <ol className="list-decimal pl-5 text-xs">
              {steps.map((s, i) => (
                <li key={i}>{actions[s]}</li>
              ))}
            </ol>
          </div>
        </>
      )}
      <Button type="button" variant="outline" className="mt-4" onClick={clear}>
        Limpar simulação
      </Button>
    </details>
  );
}
