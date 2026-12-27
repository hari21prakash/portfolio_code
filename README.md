# Portfolio CMS: phases 1 to 5

Upgrading from phase 3: run `dotnet ef migrations add Media` in backend.
Also set CLOUDINARY_CLOUD, CLOUDINARY_KEY and CLOUDINARY_SECRET, and allow PDF delivery in Cloudinary (Settings > Security).
Before deploying, replace YOUR-API in frontend/public/_redirects, and set Site URL in the dashboard.

Upgrading from phase 2: run `dotnet ef migrations add Pages` in backend.

Upgrading from phase 1: run `dotnet ef migrations add Content` in backend (new installs only need `Initial`).

## Backend (.NET 8 SDK)
Set environment variables:
- DATABASE_URL: Npgsql format, `Host=...;Database=...;Username=...;Password=...;SSL Mode=Require` (not Neon's postgresql:// URL)
- JWT_KEY: random, 32+ characters
- ADMIN_EMAIL, ADMIN_PASSWORD (12+ characters; used only to create the first admin)
- CORS_ORIGIN: frontend origin, e.g. http://localhost:5173

    cd backend
    dotnet tool install -g dotnet-ef --version 8.0.11
    dotnet ef migrations add Initial   # once; commit the Migrations folder
    ASPNETCORE_ENVIRONMENT=Development dotnet run

Swagger is at /swagger (development only).

## Frontend (Node 20+)
    cd frontend
    echo "VITE_API_URL=http://localhost:5000" > .env   # use the port dotnet run prints
    npm install && npm run dev

## Deploy
- Neon: create a database.
- Render: Web Service, Docker runtime (Render has no native .NET), root `backend`, set the variables above.
- Netlify: base `frontend`, build `npm run build`, publish `frontend/dist`, set VITE_API_URL.

## Test
Sign in at /admin, add a published project, check /, edit it, unpublish it, delete it.

## Next phases
2. Profile, About, Skills, Experience, Education, Certifications
3. Menu Manager, Page Builder, Social links, Contact inbox
4. Media library and resume (object storage), SEO, audit logs, visual design, layered architecture

API reference: run in Development and open /swagger.
