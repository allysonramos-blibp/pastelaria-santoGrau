import JSZip from 'jszip';
import { Product } from '../types';
import { CATEGORY_LABELS } from '../data/initialData';

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildPrintableHtml(product: Product): string {
  const categoryLabel = CATEGORY_LABELS[product.category] || 'Recurso Pedagógico';
  const contentsList = (product.contents || [])
    .map(
      (item, idx) => `
      <div class="check-item">
        <span class="num">${idx + 1}</span>
        <span>${escapeHtml(item)}</span>
      </div>`
    )
    .join('');

  const bnccBadges = (product.bnccCodes || [])
    .map((code) => `<span class="badge">${escapeHtml(code)}</span>`)
    .join('');

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(product.name)} — Um Minuto</title>
  <style>
    @page { size: A4; margin: 18mm; }
    body { font-family: 'Segoe UI', Arial, sans-serif; color: #3f2e3e; margin: 0; background: #fffdf9; }
    .sheet { max-width: 780px; margin: 0 auto; padding: 28px; border: 4px dashed ${escapeHtml(product.themeColor || '#6d28d9')}; border-radius: 24px; background: #fff; }
    .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #f3e8ff; padding-bottom: 16px; margin-bottom: 22px; }
    .brand { font-size: 24px; font-weight: 800; color: #6d28d9; }
    .tag { background: #fef9c3; color: #6d28d9; padding: 6px 14px; border-radius: 999px; font-size: 12px; font-weight: 700; }
    h1 { font-size: 28px; color: ${escapeHtml(product.themeColor || '#6d28d9')}; margin: 0 0 10px; }
    .meta { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 18px; font-size: 13px; color: #6b536b; }
    .desc { font-size: 15px; line-height: 1.6; background: #f8f5ff; padding: 14px 18px; border-radius: 14px; }
    h2 { font-size: 18px; color: #6d28d9; margin: 22px 0 12px; }
    .check-item { display: flex; align-items: center; gap: 10px; padding: 10px 12px; margin-bottom: 8px; background: #f0fdfa; border-left: 4px solid #0d9488; border-radius: 10px; font-size: 14px; font-weight: 600; }
    .num { background: #0d9488; color: #fff; width: 24px; height: 24px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 800; flex-shrink: 0; }
    .badge { display: inline-block; background: #ede9fe; color: #5b21b6; padding: 4px 10px; border-radius: 999px; font-size: 12px; font-weight: 700; margin-right: 6px; }
    .worksheet { margin-top: 28px; page-break-before: always; padding: 24px; border: 3px solid #facc15; border-radius: 18px; background: #fffef5; }
    .line { border-bottom: 1.5px dotted #a78bfa; height: 28px; margin-bottom: 8px; }
    .box { height: 140px; border: 2px dashed #0d9488; border-radius: 14px; margin-top: 14px; display: flex; align-items: center; justify-content: center; color: #64748b; font-size: 13px; }
    .footer { margin-top: 24px; text-align: center; font-size: 12px; color: #7c657c; }
    @media print { .no-print { display: none; } body { background: #fff; } }
    .print-btn { background: #6d28d9; color: #fff; border: none; padding: 12px 20px; border-radius: 12px; font-size: 14px; font-weight: 700; cursor: pointer; margin-bottom: 18px; }
  </style>
</head>
<body>
  <div class="sheet">
    <button class="print-btn no-print" onclick="window.print()">Imprimir / Salvar como PDF (A4)</button>
    <div class="header">
      <div class="brand">Um Minuto</div>
      <div class="tag">${escapeHtml(categoryLabel)}</div>
    </div>
    <h1>${escapeHtml(product.name)}</h1>
    <div class="meta">
      <span><strong>Faixa Etária:</strong> ${escapeHtml(product.ageRange)}</span>
      <span>•</span>
      <span><strong>Formato:</strong> ${escapeHtml(product.format)}</span>
      <span>•</span>
      <span><strong>Páginas do kit completo:</strong> ${product.pagesCount} págs</span>
    </div>
    <p class="desc">${escapeHtml(product.fullDescription)}</p>
    ${bnccBadges ? `<div style="margin-top:12px;">${bnccBadges}</div>` : ''}
    <h2>O que está incluso neste material:</h2>
    ${contentsList}
    <div class="footer">
      Um Minuto — Ideias que ensinam, inspiram e transformam.<br />
      Uso exclusivo pedagógico e pessoal. Proibida a revenda ou redistribuição sem autorização.
    </div>
  </div>

  <div class="sheet worksheet">
    <div class="header">
      <div class="brand">Folha de Atividade & Registro</div>
      <div class="tag">${escapeHtml(product.name)}</div>
    </div>
    <p style="font-size:14px;"><strong>Aluno(a):</strong> __________________________________________ &nbsp;&nbsp; <strong>Data:</strong> ____/____/______</p>
    <p style="font-size:14px;"><strong>Turma:</strong> _______________________ &nbsp;&nbsp; <strong>Professora:</strong> ____________________________________</p>
    <h2>1. Espaço criativo para desenhar, colar ou registrar a atividade:</h2>
    <div class="box">Desenhe ou cole aqui o resultado da sua vivência pedagógica!</div>
    <h2>2. Anotações da Professora / Observações de Desenvolvimento:</h2>
    <div class="line"></div>
    <div class="line"></div>
    <div class="line"></div>
    <div class="line"></div>
    <div class="footer">Material produzido com carinho por <strong>Um Minuto — Recursos Pedagógicos</strong></div>
  </div>
</body>
</html>`;
}

function dataUrlToBlob(dataUrl: string): Blob {
  const [header, base64] = dataUrl.split(',');
  const mimeMatch = header?.match(/data:([^;]+)/);
  const mime = mimeMatch ? mimeMatch[1] : 'application/octet-stream';
  const binary = atob(base64 || '');
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

export async function downloadProductKit(product: Product): Promise<void> {
  try {
    const { apiService } = await import('../services/api');
    const custom = await apiService.getProductFile(product.id);

    // Multi-file pasta/kit bundle: package all real PDFs into a single .ZIP
    if (custom?.bundleFiles && custom.bundleFiles.length > 0) {
      const zip = new JSZip();
      const safeBase =
        (custom.fileName || product.fileName || product.slug || 'um-minuto-kit')
          .replace(/\.(zip|pdf)$/i, '');
      const externalLinks: string[] = [];
      let addedFiles = 0;

      for (const item of custom.bundleFiles) {
        const entryName = item.fileName || `${item.productId}.pdf`;
        if (item.fileDataUrl) {
          zip.file(entryName, dataUrlToBlob(item.fileDataUrl));
          addedFiles += 1;
        } else if (item.downloadUrl && item.downloadUrl.startsWith('/')) {
          const resp = await fetch(item.downloadUrl);
          if (resp.ok) {
            const blob = await resp.blob();
            zip.file(entryName, blob);
            addedFiles += 1;
          }
        } else if (item.downloadUrl && /^https?:\/\//i.test(item.downloadUrl)) {
          externalLinks.push(`- ${item.name}: ${item.downloadUrl}`);
        }
      }

      const readmeLines = [
        `UM MINUTO — RECURSOS PEDAGÓGICOS`,
        `Pasta Completa: ${product.name}`,
        ``,
        `Arquivos inclusos (${custom.bundleFiles.length}):`,
        ...custom.bundleFiles.map((f, idx) => `  ${idx + 1}. ${f.name} (${f.fileName})`),
        ...(externalLinks.length > 0
          ? [``, `Links externos inclusos:`, ...externalLinks]
          : []),
        ``,
        `Todos os arquivos em PDF estão prontos para imprimir em papel A4.`,
        `Com carinho, Equipe Um Minuto.`,
      ];
      zip.file('LEIA-ME-Conteudo-da-Pasta.txt', readmeLines.join('\n'));

      if (addedFiles > 0 || externalLinks.length > 0) {
        const blob = await zip.generateAsync({ type: 'blob' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `${safeBase}.zip`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(url), 2000);
        return;
      }
    }

    if (custom?.fileDataUrl) {
      const blob = dataUrlToBlob(custom.fileDataUrl);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = custom.fileName || product.fileName || `${product.slug || 'material'}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 15000);
      return;
    }
    if (custom?.downloadUrl) {
      if (custom.downloadUrl.startsWith('/')) {
        const link = document.createElement('a');
        link.href = custom.downloadUrl;
        link.download = custom.fileName || product.fileName || `${product.slug || 'material'}.pdf`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        return;
      }
      if (/^https?:\/\//i.test(custom.downloadUrl)) {
        const link = document.createElement('a');
        link.href = custom.downloadUrl;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        return;
      }
    }
  } catch {
    // Fallback to generated printable ZIP kit
  }

  const zip = new JSZip();
  const safeBase = product.fileName.replace(/\.pdf$/i, '') || product.slug || 'um-minuto-kit';

  const instructions = [
    `UM MINUTO — RECURSOS PEDAGÓGICOS`,
    `Ideias que ensinam, inspiram e transformam.`,
    ``,
    `Material: ${product.name}`,
    `Categoria: ${CATEGORY_LABELS[product.category] || product.category}`,
    `Faixa etária: ${product.ageRange}`,
    `Formato: ${product.format}`,
    `BNCC: ${(product.bnccCodes || []).join(', ') || 'Consulte o guia pedagógico'}`,
    ``,
    `COMO IMPRIMIR:`,
    `1. Abra o arquivo "${safeBase}-Imprimivel.html" no seu navegador.`,
    `2. Clique em "Imprimir / Salvar como PDF (A4)".`,
    `3. Recomenda-se papel offset 120g ou 180g para cartões, roletas e painéis.`,
    ``,
    `CONTEÚDO DO KIT:`,
    ...(product.contents || []).map((c, i) => `  ${i + 1}. ${c}`),
    ``,
    `Com carinho, Equipe Um Minuto.`,
  ].join('\n');

  zip.file('LEIA-ME-Instrucoes.txt', instructions);
  zip.file(`${safeBase}-Imprimivel.html`, buildPrintableHtml(product));

  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${safeBase}.zip`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
