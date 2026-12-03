# WishLot — Christmas Gift Draw & Wishlist Board

A mobile-first Next.js + Supabase web app for classroom Christmas parties:
- **Conflict-Free & Redundancy-Free Draw Lots**: Uses an atomic Postgres single-cycle derangement (`start_party_draw`) so every participant gives to and receives from exactly one unique person—no self-draws, no duplicates, and never gets stuck on the last student.
- **Private PIN-Protected Reveal**: Students join with a Party Code, their name, and a personal PIN, then tap to draw their lot privately on their own phone.
- **Live Digital Wishlist Board**: Everyone can pin gift ideas, size/color notes, estimated prices, and shop links to the shared class board. Your assigned Monito/Monita's wishes are automatically highlighted for you.

## 1. Set Up Supabase

1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** in your Supabase Dashboard, paste the contents of [`supabase/schema.sql`](supabase/schema.sql), and click **Run**.
3. Go to **Project Settings → API** and copy:
   - **Project URL** (`NEXT_PUBLIC_SUPABASE_URL`)
   - **anon public key** (`NEXT_PUBLIC_SUPABASE_ANON_KEY`)

## 2. Run Locally

```bash
cp .env.example .env.local
# Fill in NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local

npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## 3. Push to GitHub & Deploy on Vercel

1. Initialize Git and push to your GitHub repository:
   ```bash
   git init
   git add .
   git commit -m "Initial Monito & Monita app"
   git branch -M main
   git remote add origin https://github.com/<your-username>/<your-repo>.git
   git push -u origin main
   ```
2. Go to [vercel.com](https://vercel.com), click **Add New → Project**, and import your GitHub repository.
3. Add these **Environment Variables** in Vercel:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
4. Click **Deploy** and share the live URL + Party Code with your class!
