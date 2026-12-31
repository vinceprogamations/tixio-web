import { onSnapshot, type DocumentData, type Query, type QueryDocumentSnapshot } from "firebase/firestore";

/**
 * Acompanha uma lista e separa "não há nada" de "não deu para carregar".
 * Sem conexão, o Firestore entrega uma lista vazia do cache em vez de um erro.
 */
export function listen(source: Query, onDocs: (docs: QueryDocumentSnapshot<DocumentData>[]) => void, onFail: () => void) {
  let loaded = false; // depois da primeira resposta do servidor, lista vazia é lista vazia, mesmo sem internet
  return onSnapshot(
    source,
    { includeMetadataChanges: true },
    (snap) => {
      if (!snap.metadata.fromCache) loaded = true;
      if (snap.empty && !loaded) onFail();
      else onDocs(snap.docs);
    },
    (error) => {
      console.error("Erro ao carregar a lista:", error);
      onFail();
    },
  );
}
