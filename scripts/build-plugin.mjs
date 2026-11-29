import { build } from 'esbuild';

await build({ entryPoints: ['src/plugin/index.ts'], outfile: 'dist/plugin.js', bundle: true, platform: 'node', format: 'esm', target: 'node22', external: ['@deepseek-ai/*'] });
await build({
  entryPoints: ['client/index.tsx'], outfile: 'dist/client.js', bundle: true, platform: 'browser', format: 'cjs', target: 'es2022',
  external: ['react', 'react/jsx-runtime', '@deepseek-ai/*'], loader: { '.css': 'text' },
  banner: { js: 'window.__ModuleLoader__.load({id:"dsh-shopify",factory:(require)=>{var module={exports:{}};var exports=module.exports;' },
  footer: { js: 'return module.exports;}});' },
});
