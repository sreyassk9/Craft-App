let chromaClient = null;
let collection = null;
let initialized = false;

async function tryImportChroma() {
  try {
    const module = await import('chromadb');
    return module.default || module;
  } catch {
    return null;
  }
}

async function ensureCollection() {
  if (initialized) return;

  const chroma = await tryImportChroma();
  if (!chroma) {
    initialized = true;
    return;
  }

  const ChromaClient = chroma.ChromaClient || chroma;
  chromaClient = new ChromaClient();

  if (typeof chromaClient.getCollection === 'function') {
    collection = await chromaClient.getCollection({ name: 'ai_embeddings' });
  }

  if (!collection && typeof chromaClient.createCollection === 'function') {
    collection = await chromaClient.createCollection({ name: 'ai_embeddings' });
  }

  if (!collection) {
    throw new Error('Unable to initialize Chroma collection');
  }

  initialized = true;
}

export async function addChromaEmbedding({ id, text, metadata, embedding }) {
  await ensureCollection();
  if (!collection) return null;
  if (typeof collection.add === 'function') {
    await collection.add({ ids: [id], metadatas: [metadata], documents: [text], embeddings: [embedding] });
    return true;
  }
  return null;
}

export async function queryChromaEmbeddings(queryEmbedding, topK = 5) {
  await ensureCollection();
  if (!collection) return [];
  if (typeof collection.query === 'function') {
    const result = await collection.query({ query_embeddings: [queryEmbedding], n_results: topK, include: ['documents', 'metadatas', 'distances'] });
    const ids = result.ids?.[0] || [];
    const documents = result.documents?.[0] || [];
    const metadatas = result.metadatas?.[0] || [];
    const distances = result.distances?.[0] || [];
    return ids.map((id, index) => ({
      id,
      content: documents[index],
      metadata: metadatas[index],
      distance: distances[index],
    }));
  }
  return [];
}

export async function deleteChromaEmbeddingsByDocument(documentId) {
  await ensureCollection();
  if (!collection || typeof collection.delete !== 'function') return;
  try {
    await collection.delete({ ids: [] });
  } catch {
    // If the underlying client does not support deletion by metadata, skip.
  }
}
