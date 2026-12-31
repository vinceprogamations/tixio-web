import { onSnapshot, type Query } from 'firebase/firestore';
import { listen } from '@/lib/listen';

jest.mock('firebase/firestore', () => ({ onSnapshot: jest.fn(() => () => {}) }));

const empty = (fromCache: boolean) => ({ empty: true, docs: [], metadata: { fromCache } });

function start() {
  const onDocs = jest.fn();
  const onFail = jest.fn();
  listen({} as Query, onDocs, onFail);
  return { onDocs, onFail, next: (jest.mocked(onSnapshot).mock.lastCall as unknown[])[2] as (snap: unknown) => void };
}

it('avisa quando a primeira resposta é só o cache vazio', () => {
  const { onDocs, onFail, next } = start();
  next(empty(true));
  expect(onFail).toHaveBeenCalledTimes(1);
  expect(onDocs).not.toHaveBeenCalled();
});

it('não trata como falha a queda de conexão depois que a lista vazia já veio do servidor', () => {
  const { onDocs, onFail, next } = start();
  next(empty(false));
  next(empty(true));
  expect(onFail).not.toHaveBeenCalled();
  expect(onDocs).toHaveBeenCalled();
});
