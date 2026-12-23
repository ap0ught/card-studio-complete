const { timingSafeEqual } = require("node:crypto");
const { Readable } = require("node:stream");
const { pipeline } = require("node:stream/promises");

const slots = /^(?:[678]-0|[2345]-[01]|1-[0-4])$/;

module.exports = async function portrait(request, response) {
  response.setHeader("Cache-Control", "private, no-store");
  const secret = process.env.PHOTO_UPLOAD_KEY;
  if (!secret || !process.env.BLOB_READ_WRITE_TOKEN) {
    return response.status(503).json({error:"Private photo storage has not been configured."});
  }
  const expected = Buffer.from("Bearer "+secret);
  const provided = Buffer.from(request.headers.authorization || "");
  if (expected.length !== provided.length || !timingSafeEqual(expected,provided)) {
    return response.status(401).json({error:"The storage key was not accepted."});
  }
  const slot = request.query.slot;
  if (typeof slot !== "string" || !slots.test(slot)) {
    return response.status(400).json({error:"Unknown card slot."});
  }
  if (!["GET","POST"].includes(request.method)) {
    response.setHeader("Allow", "GET, POST");
    return response.status(405).end();
  }
  const path = "mayfield-portraits/"+slot+".jpg";
  try {
    const {get,put} = await import("@vercel/blob");
    if (request.method === "POST") {
      const encoded = request.body?.jpeg;
      if (typeof encoded !== "string" || encoded.length>3600000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) {
        return response.status(400).json({error:"Select a JPEG portrait under 2.7 MB."});
      }
      const bytes = Buffer.from(encoded,"base64");
      if (bytes[0]!==255 || bytes[1]!==216 || bytes[2]!==255 || bytes.at(-2)!==255 || bytes.at(-1)!==217) {
        return response.status(400).json({error:"Invalid JPEG data."});
      }
      await put(path,bytes,{access:"private",contentType:"image/jpeg",allowOverwrite:true,
        addRandomSuffix:false,cacheControlMaxAge:60});
      return response.status(200).json({saved:true});
    }
    const result = await get(path,{access:"private",useCache:false});
    if (!result?.stream) return response.status(404).json({error:"No stored portrait for this card yet."});
    response.setHeader("Content-Type","image/jpeg");
    await pipeline(Readable.fromWeb(result.stream),response);
  } catch {
    if (!response.headersSent) return response.status(502).json({error:"Vercel Blob could not complete this request."});
    response.destroy();
  }
};
