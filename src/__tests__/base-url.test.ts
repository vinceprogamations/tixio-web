import { baseUrl } from "@/lib/email";

jest.mock("@/lib/firebase-admin", () => ({ adminDb: {} }));
jest.mock("firebase-admin/firestore", () => ({ FieldValue: {} }));

describe("endereço dos links dos e-mails", () => {
  const original = process.env;
  const withEnv = (env: Partial<NodeJS.ProcessEnv>) => {
    process.env = { ...original, NEXT_PUBLIC_BASE_URL: "", ...env } as NodeJS.ProcessEnv;
  };
  afterEach(() => { process.env = original; });

  it("aponta para o site publicado quando a produção não define o endereço", () => {
    withEnv({ NODE_ENV: "production" });
    expect(baseUrl()).toBe("https://tixio.vercel.app");
  });

  it("aponta para a cópia local durante o desenvolvimento", () => {
    withEnv({ NODE_ENV: "development" });
    expect(baseUrl()).toBe("http://localhost:3000");
  });

  it("respeita o endereço configurado, sem barra no fim", () => {
    withEnv({ NODE_ENV: "production", NEXT_PUBLIC_BASE_URL: "https://exemplo.test/" });
    expect(baseUrl()).toBe("https://exemplo.test");
  });
});
