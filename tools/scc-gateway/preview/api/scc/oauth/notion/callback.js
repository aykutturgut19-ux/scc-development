'use strict';
module.exports=function(req,res){
 res.setHeader('Cache-Control','no-store');
 res.setHeader('Referrer-Policy','no-referrer');
 res.setHeader('Content-Type','application/json');
 if(req.method!=='GET'){res.statusCode=405;return res.end(JSON.stringify({error:'method_not_allowed'}));}
 // Fail closed until durable one-use session storage and owner authorization are configured.
 res.statusCode=503;
 return res.end(JSON.stringify({error:'oauth_not_configured'}));
};
