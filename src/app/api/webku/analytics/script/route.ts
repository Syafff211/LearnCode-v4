export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const script = `(()=>{const s=document.currentScript;const id=s&&s.getAttribute("data-site-id");if(!id)return;const endpoint=new URL("/api/webku/analytics",s.src).toString();const payload=JSON.stringify({siteId:id});try{if(navigator.sendBeacon){navigator.sendBeacon(endpoint,new Blob([payload],{type:"text/plain;charset=UTF-8"}));}else{fetch(endpoint,{method:"POST",mode:"no-cors",body:payload,keepalive:true});}}catch(_){}})();`;
  return new Response(script, {
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
