'use client';

import { useParams } from 'next/navigation';
import { BlogEditorScreen } from '@/components/blog/blog-editor-screen';

export default function EditarArtigoPage() {
  const { slug } = useParams<{ slug: string }>();
  return <BlogEditorScreen slug={slug} />;
}
