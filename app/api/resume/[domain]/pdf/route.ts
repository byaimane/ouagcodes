import { NextResponse, type NextRequest } from 'next/server';
import { getPortfolioView } from '@/lib/portfolio';
import { generateResumePdf } from '@/lib/pdf';

export const runtime = 'nodejs'; // pdfkit needs Node
export const dynamic = 'force-dynamic';

/** Download ATS-Friendly Technical CV (PDF) — free for everyone. */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ domain: string }> }) {
  const { domain } = await params;
  const view = await getPortfolioView(decodeURIComponent(domain));
  if (!view) return NextResponse.json({ error: 'Portfolio not found' }, { status: 404 });

  try {
    const pdf = await generateResumePdf(view);
    const filename = `${view.profile.username}-technical-cv.pdf`;
    return new NextResponse(new Uint8Array(pdf), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Content-Length': String(pdf.length),
        'Cache-Control': 'private, max-age=0, no-store',
      },
    });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'PDF generation failed' }, { status: 500 });
  }
}
