function authorized(req,token){return typeof token==='string'&&token.length>=32&&typeof req.headers?.authorization==='string'&&req.headers.authorization==='Bearer '+token;}
module.exports=authorized;
