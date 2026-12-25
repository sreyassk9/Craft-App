import { Client } from 'pg';
import { addChromaEmbedding, queryChromaEmbeddings, deleteChromaEmbeddingsByDocument } from './chromaStoreProvider.js';

let pgClient = null;
let pgInitialized = false;
let pgAvailable = false;
let pgDimension = null;

const vectorDbUrl = process.env.VECTOR_DATABASE_URL || process.env.DATABASE_URL;

function hasPostgresUrl(value) {
  return typeof value === 'string' && /^(postgres|postgresql):\/\//i.test(value);
}

async function initializePg() {
  if (pgInitialized) return;
  pgInitialized = true;
  if (!hasPostgresUrl(vectorDbUrl)) {
    return;
  }

  try {
    pgClient = new Client({ connectionString: vectorDbUrl });
    await pgClient.connect();
    await pgClient.query('CREATE EXTENSION IF NOT EXISTS vector;');
    await pgClient.query(`CREATE TABLE IF NOT EXISTS ai_vector_meta (key text PRIMARY KEY, value jsonb);`);
    const meta = await pgClient.query(`SELECT value FROM ai_vector_meta WHERE key = 'vector_dimension'`);
    if (meta.rowCount) {
      pgDimension = Number(meta.rows[0].value.dimension);
    }
    const tableExists = await pgClient.query(`SELECT to_regclass('public.ai_embeddings') AS table_name;`);
    if (!tableExists.rows[0].table_name && pgDimension) {
      await pgClient.query(`CREATE TABLE IF NOT EXISTS ai_embeddings (id text PRIMARY KEY, document_id text, content text, metadata jsonb, embedding vector(${pgDimension}), created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now());`);
      await pgClient.query(`CREATE INDEX IF NOT EXISTS ai_embeddings_embedding_idx ON ai_embeddings USING ivfflat (embedding vector_cosine_ops) WITH (lists = 128);`);
    }
    pgAvailable = true;
  } catch {
    pgAvailable = false;
  }
}

async function ensurePgTable(dimension) {
  if (!pgAvailable || !pgClient) return;
  if (pgDimension && pgDimension !== dimension) {
    return;
  }
  if (!pgDimension) {
    pgDimension = dimension;
    await pgClient.query(`INSERT INTO ai_vector_meta (key, value) VALUES ('vector_dimension', $1) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;`, [JSON.stringify({ dimension })]);
    await pgClient.query(`CREATE TABLE IF NOT EXISTS ai_embeddings (id text PRIMARY KEY, document_id text, content text, metadata jsonb, embedding vector(${dimension}), created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now());`);
    try {
      await pgClient.query(`CREATE INDEX IF NOT EXISTS ai_embeddings_embedding_idx ON ai_embeddings USING ivfflat (embedding vector_cosine_ops) WITH (lists = 128);`);
    } catch {
      // index is optional
    }
  }
}

async function stringifyVector(embedding) {
  return `[${embedding.map((value) => Number(value).toFixed(12)).join(',')}]`;
}

export async function upsertEmbedding(record) {
  await initializePg();
  if (pgAvailable && pgClient) {
    try {
      await ensurePgTable(record.embedding.length);
      const vectorLiteral = await stringifyVector(record.embedding);
      await pgClient.query(
        `INSERT INTO ai_embeddings (id, document_id, content, metadata, embedding, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5::vector, now(), now())
         ON CONFLICT (id) DO UPDATE SET content = EXCLUDED.content, metadata = EXCLUDED.metadata, embedding = EXCLUDED.embedding, updated_at = now();`,
        [record.id, record.documentId, record.text, record.metadata, vectorLiteral],
      );
      return;
    } catch {
      // fallback to Chroma if vector storage fails
    }
  }
  await addChromaEmbedding({ id: record.id, text: record.text, metadata: record.metadata, embedding: record.embedding });
}

export async function searchEmbeddings(queryEmbedding, topK = 5) {
  await initializePg();
  if (pgAvailable && pgClient && pgDimension === queryEmbedding.length) {
    try {
      const vectorLiteral = await stringifyVector(queryEmbedding);
      const result = await pgClient.query(
        `SELECT id, document_id, content, metadata, embedding <=> $1::vector AS distance
         FROM ai_embeddings
         ORDER BY embedding <=> $1::vector
         LIMIT $2;`,
        [vectorLiteral, topK],
      );
      return result.rows;
    } catch {
      // fall through to Chroma fallback
    }
  }
  return queryChromaEmbeddings(queryEmbedding, topK).then((rows) =>
    rows.map((item) => ({
      id: item.id,
      document_id: item.metadata?.documentId,
      content: item.content,
      metadata: item.metadata,
      distance: item.distance,
    })),
  );
}

export async function deleteEmbeddingsByDocument(documentId) {
  await initializePg();
  if (pgAvailable && pgClient) {
    try {
      await pgClient.query('DELETE FROM ai_embeddings WHERE document_id = $1;', [documentId]);
      return;
    } catch {
      // fall back
    }
  }
  await deleteChromaEmbeddingsByDocument(documentId);
}
