# EMS frontend

## API configuration

The frontend reads `VITE_API_URL` at build time. When it is unset, requests use same-origin `/api`. The included Caddy config reverse proxies `/api/*` to `ems-backend:4300`.

For another API host, set `VITE_API_URL` to its API root, such as `https://api.example.com/api`. For local development, add `VITE_API_URL=http://localhost:4300/api` to `.env.local` and restart Vite. Docker builds accept `--build-arg VITE_API_URL=https://api.example.com/api`.

## Available API integration

The frontend calls `POST /auth/login` with `{ "email": "...", "password": "..." }`. The response needs a `token` (or `accessToken`) and a `user` object with a `role` or `userType`. Task dashboards can display a `tasks` array from the response or from `user.tasks`.

The current backend does not expose `GET /auth/me` or `/tasks`, so the frontend does not call those endpoints. Task creation is unavailable until the backend provides a route for it.
