// Retire the old route even when this update is unpacked over an existing deployment.
module.exports = function retiredPortrait(_request, response) {
  response.setHeader("Cache-Control", "no-store");
  return response.status(410).json({error:"Photos are stored in the browser now."});
};
