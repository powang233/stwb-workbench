import {defineConfig} from "vite";
import pkg from "./package.json" with {type:"json"};
export default defineConfig({define:{__APP_VERSION__:JSON.stringify(pkg.version)},esbuild:{charset:"utf8"},server:{fs:{strict:false},proxy:{"/api":{target:"http://127.0.0.1:4178",changeOrigin:true}}}});