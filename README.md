# agentic-app

Biblioteca de fotos para un jardín de infancia, construida como caso de aprendizaje de aplicaciones agentic.

Stack: Next.js 15 (App Router) + TypeScript + Tailwind. IA: Claude Sonnet 4.6 vía `tool_use` para tagging y búsqueda. Despliegue: AWS via SST v3 (S3, DynamoDB, Cognito, Lambda).

Ver `.env.example` para variables de entorno. Para probar localmente:

```bash
npm install
npm run dev   # UI con datos mock
```

Con `ANTHROPIC_API_KEY` en `.env.local` se activa el tagging real y la búsqueda en lenguaje natural.
