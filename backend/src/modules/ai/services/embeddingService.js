import { prisma } from '../../../index.js';
import { embedText } from '../providers/index.js';
import {
  upsertEmbedding,
  deleteEmbeddingsByDocument,
  searchEmbeddings,
} from '../providers/vectorStoreProvider.js';
import { parseUploadedText } from '../utils/documentParser.js';

const CHUNK_SIZE = 700;
const CHUNK_OVERLAP = 100;

function chunkText(text) {
  const chunks = [];
  let start = 0;
  while (start < text.length) {
    const end = Math.min(start + CHUNK_SIZE, text.length);
    const chunk = text.slice(start, end).trim();
    if (chunk) {
      chunks.push(chunk);
    }
    start += CHUNK_SIZE - CHUNK_OVERLAP;
  }
  return chunks;
}

export async function indexDocumentEmbeddings(document, model) {
  const chunks = chunkText(document.content);
  const embeddings = await embedText(chunks, model);

  await Promise.all(
    chunks.map(async (chunk, index) => {
      const embeddingId = `${document.id}:${index}`;
      const vector = embeddings[index];
      await prisma.embedding.upsert({
        where: { id: embeddingId },
        create: {
          id: embeddingId,
          document_id: document.id,
          text: chunk,
          metadata: JSON.stringify({ source: document.source, title: document.title }),
        },
        update: {
          text: chunk,
          metadata: JSON.stringify({ source: document.source, title: document.title }),
          updated_at: new Date(),
        },
      });
      await upsertEmbedding({
        id: embeddingId,
        documentId: document.id,
        text: chunk,
        metadata: { title: document.title, source: document.source },
        embedding: vector,
      });
    }),
  );
}

export async function removeDocumentEmbeddings(documentId) {
  await deleteEmbeddingsByDocument(documentId);
  await prisma.embedding.deleteMany({ where: { document_id: documentId } });
}

export async function searchKnowledgeChunks(query, topK = 5) {
  let documentEmbedding;
  try {
    const embeddings = await embedText(query, process.env.EMBEDDING_MODEL || 'nomic-embed-text');
    documentEmbedding = Array.isArray(embeddings[0]) ? embeddings[0] : embeddings;
  } catch (error) {
    console.warn('Knowledge search skipped because embedding generation failed:', error?.message || error);
    return [];
  }

  const matches = await upsertEmbedding.search ? await upsertEmbedding.search(documentEmbedding, topK) : [];
  if (matches && Array.isArray(matches)) {
    return matches.map((match) => ({
      id: match.id,
      documentId: match.document_id,
      documentTitle: match.metadata?.title || 'Document',
      text: match.content,
      score: match.distance,
    }));
  }

  const results = await searchEmbeddings(documentEmbedding, topK);
  if (results && results.length) {
    return results.map((record) => {
      let metadata = {};
      try {
        metadata = typeof record.metadata === 'string' ? JSON.parse(record.metadata) : record.metadata || {};
      } catch {
        metadata = {};
      }
      return {
        id: record.id,
        documentId: record.document_id,
        documentTitle: metadata.title || 'Document',
        text: record.content,
        score: record.distance || 0,
      };
    });
  }

  const fallbackResults = await prisma.embedding.findMany({ take: topK });
  return fallbackResults.map((record) => {
    let metadata = {};
    try {
      metadata = typeof record.metadata === 'string' ? JSON.parse(record.metadata) : record.metadata || {};
    } catch {
      metadata = {};
    }
    return {
      id: record.id,
      documentId: record.document_id,
      documentTitle: metadata.title || 'Document',
      text: record.text,
      score: 0,
    };
  });
}

export async function parseAndIndexFile(file) {
  const parsed = await parseUploadedText(file);
  const document = await prisma.knowledgeDocument.create({
    data: {
      title: parsed.title,
      source: parsed.source,
      source_type: parsed.sourceType,
      content: parsed.content,
      metadata: JSON.stringify(parsed.metadata || {}),
    },
  });
  await indexDocumentEmbeddings(document, process.env.EMBEDDING_MODEL || 'nomic-embed-text');
  return document;
}
