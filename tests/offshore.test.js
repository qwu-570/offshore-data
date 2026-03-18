const request = require("supertest");
const { app } = require("../src/app");

describe("ICIJ API proxy", () => {
  beforeEach(() => {
    global.fetch = jest.fn();
  });

  afterEach(() => {
    delete global.fetch;
  });

  test("GET /icij/manifest proxies manifest", async () => {
    global.fetch.mockResolvedValueOnce({
      status: 200,
      json: async () => ({ name: "ICIJ Reconciliation API" }),
    });

    const res = await request(app).get("/icij/manifest");

    expect(res.statusCode).toBe(200);
    expect(res.body.name).toBe("ICIJ Reconciliation API");
  });

  test("GET /icij/search requires q", async () => {
    const res = await request(app).get("/icij/search");

    expect(res.statusCode).toBe(400);
    expect(res.body).toEqual({ error: "q is required" });
  });

  test("GET /icij/search proxies query", async () => {
    global.fetch.mockResolvedValueOnce({
      status: 200,
      json: async () => ({ result: [{ id: "1", name: "ACME LTD" }] }),
    });

    const res = await request(app).get("/icij/search?q=acme&type=entity");

    expect(res.statusCode).toBe(200);
    expect(res.body.result[0].name).toBe("ACME LTD");
  });

  test("GET /icij/nodes/:id proxies node", async () => {
    global.fetch.mockResolvedValueOnce({
      status: 200,
      json: async () => ({ id: "node-1", name: "ACME LTD" }),
    });

    const res = await request(app).get("/icij/nodes/node-1");

    expect(res.statusCode).toBe(200);
    expect(res.body.name).toBe("ACME LTD");
  });
});
