const counts = [1, 1, 1, 2, 2, 2, 2, 5];

module.exports = function project(request, response) {
  response.setHeader("Cache-Control", "no-store");
  if (request.method === "GET") {
    return response.status(200).json({name: "Mayfield Hall", backupVersion: 1});
  }
  if (request.method !== "POST") {
    response.setHeader("Allow", "GET, POST");
    return response.status(405).end();
  }
  const manifest = request.body;
  const valid = manifest?.version === 1 && Array.isArray(manifest.counts) &&
    manifest.counts.length === counts.length && counts.every((count, index) => count === manifest.counts[index]);
  return response.status(valid ? 200 : 422).json({valid});
};
