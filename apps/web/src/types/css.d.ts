// Allow side-effect CSS imports (e.g., `import './globals.css'`)
declare module '*.css' {
  const source: string;
  export default source;
}
