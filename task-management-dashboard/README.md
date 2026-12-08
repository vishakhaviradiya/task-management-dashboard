# Task Management Dashboard

A React task-management dashboard built with Vite, Tailwind CSS, and Supabase.

## Features

- Sign in and sign up with Supabase authentication
- Kanban board and list views with task search, filters, sorting, and bulk actions
- Task due dates, calendar scheduling, subtasks, comments, and assignees
- Team member management, in-app notifications, and activity history
- Analytics, dark mode, and a recycle bin with task restoration

## Requirements

- Node.js and npm versions supported by the installed Vite version
- A Supabase project
- Cloudflare Turnstile site key (optional; used by the sign-in page when configured)

## Setup

1. Install dependencies:

   ```powershell
   npm install
   ```

2. Create a local environment file from the example:

   ```powershell
   Copy-Item .env.example .env
   ```

3. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env` using your Supabase project settings. Set `VITE_TURNSTILE_SITE_KEY` if you want Turnstile enabled.

4. Configure the Supabase database with the tables used by the app: `profiles`, `tasks`, `team_members`, `notifications`, and `activity_logs`. Apply appropriate Row Level Security policies for authenticated users. Database schema and policies must be configured in Supabase.

5. Start the development server:

   ```powershell
   npm run dev
   ```

## Available commands

```powershell
npm run dev     # Start the local development server
npm run lint    # Lint application source files
npm run build   # Create a production build in dist/
npm run preview # Preview the production build locally
```

## Project structure

```text
src/
  components/   Reusable UI, task forms, navigation, filters, and dialogs
  hooks/        Task, team-member, notification, and storage hooks
  pages/        Dashboard, calendar, analytics, task, team, and recycle-bin pages
  utils/        Supabase client, authentication, and task helpers
  App.jsx       Routes and shared application state
```

Keep real environment values in the local `.env` file. It is ignored by Git; `.env.example` contains placeholders for setup.
