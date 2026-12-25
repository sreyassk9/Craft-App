import path from 'path';
import { PDFParse } from 'pdf-parse';
import mammoth from 'mammoth';
import { parse as csvParse } from 'csv-parse/sync';

function normalizeText(raw) {
  return String(raw || '').replace(/\r\n/g, '\n').replace(/\n{2,}/g, '\n\n').trim();
}

function csvToText(csvBuffer) {
  const raw = csvBuffer.toString('utf-8');
  const records = csvParse(raw, { columns: true, skip_empty_lines: true });
  const lines = records.map((row) => {
    return Object.entries(row).map(([key, value]) => `${key}: ${value}`).join(' | ');
  });
  return `CSV data:\n${lines.slice(0, 25).join('\n')}`;
}

export async function parseUploadedText(file) {
  const fileName = file.originalname;
  const extension = path.extname(fileName).toLowerCase();
  let content = '';
  let sourceType = 'upload';
  let metadata = { filename: fileName, mimeType: file.mimetype || 'application/octet-stream' };

  if (extension === '.pdf') {
    const data = await PDFParse(file.buffer);
    content = normalizeText(data.text);
    sourceType = 'pdf';
  } else if (extension === '.docx') {
    const result = await mammoth.extractRawText({ buffer: file.buffer });
    content = normalizeText(result.value);
    sourceType = 'docx';
  } else if (extension === '.csv') {
    content = normalizeText(csvToText(file.buffer));
    sourceType = 'csv';
  } else {
    content = normalizeText(file.buffer.toString('utf-8'));
    if (extension === '.txt') {
      sourceType = 'txt';
    } else if (extension === '.md') {
      sourceType = 'markdown';
    } else {
      sourceType = 'text';
    }
  }

  return {
    title: fileName,
    source: fileName,
    sourceType,
    content: content || `Unable to extract content from ${fileName}`,
    metadata,
  };
}
