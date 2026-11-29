interface FetchBinding { fetch(request: Request): Promise<Response> }
interface Bindings { API?: FetchBinding; ASSETS: FetchBinding }
export default {
  async fetch(request: Request, env: Bindings): Promise<Response> {
    if (!new URL(request.url).pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    try {
      if (!env.API) throw new Error('missing_binding');
      return await env.API.fetch(request);
    } catch {
      return Response.json({ok:false,message:'暫時無法連線至展示服務。'},{status:503,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
    }
  },
};
