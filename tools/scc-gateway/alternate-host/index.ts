import {createHandler} from './handler.mjs';
import {createStatusReader} from './status-reader.mjs';
Deno.serve(createHandler({statusReader:createStatusReader({getEnv:(name:string)=>Deno.env.get(name)})}));
