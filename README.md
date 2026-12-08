# 11 Double Pass CRM

Het spelers-CRM van 11 Double Pass: startpagina met updates en gesprekskalender, pipeline, onze spelers, clubs en contacten, to-do's en documenten per speler.

Draait gratis op **Supabase** (database, inloggen, bestanden) en **Cloudflare Pages** (website), op je eigen domein.

## Bestanden

| Bestand | Wat |
|---|---|
| `index.html` | De app zelf |
| `backend.js` | Koppeling met Supabase (inloggen, opslaan, uploaden) |
| `config.js` | **Hier vul je je Supabase-gegevens in** |
| `schema.sql` | Database-opzet, plak je één keer in Supabase |
| `logo-white.png` | Logo |

## Installatie

### 1. Supabase (± 15 minuten)
1. Maak een gratis account op [supabase.com](https://supabase.com) en klik op **New project**. Kies als regio **Central EU (Frankfurt)**. Bewaar het database-wachtwoord ergens veilig.
2. Ga naar **SQL Editor**, plak de inhoud van `schema.sql` en klik op **Run**.
3. Pas onderaan in `schema.sql` de e-mailadressen van het team aan, voer alleen dat laatste blok opnieuw uit, en verwijder daarna de voorbeeldadressen:
   ```sql
   delete from public.members where email like '%@voorbeeld.nl';
   ```
4. Ga naar **Authentication → Sign In / Providers** en zet **Allow new users to sign up** uit.
5. Ga naar **Authentication → Users → Add user → Send invitation** en nodig iedereen uit (zelfde e-mailadressen als in stap 3).
6. Ga naar **Authentication → URL Configuration**:
   - *Site URL*: `https://crm.11doublepass.nl`
   - *Redirect URLs*: voeg `https://crm.11doublepass.nl` en je `…pages.dev`-adres toe.
7. Ga naar **Project Settings → API** en kopieer de **Project URL** en de **anon public key**.

### 2. config.js invullen
Open `config.js` hier op GitHub (potloodje), plak de Project URL en anon key en klik op **Commit changes**.
De anon key mag in de code staan: alleen ingelogde teamleden kunnen gegevens lezen of wijzigen (zie de regels in `schema.sql`).

### 3. Cloudflare Pages (± 10 minuten)
1. Maak een gratis account op [cloudflare.com](https://cloudflare.com).
2. **Workers & Pages → Create → Pages → Connect to Git** en kies deze repository.
3. Build-instellingen: *Framework preset* **None**, *Build command* leeg, *Build output directory* `/`.
4. Klik **Save and Deploy**. Je krijgt een adres als `spelers-crm.pages.dev`.
5. **Custom domains → Set up a domain** → `crm.11doublepass.nl`.
6. Voeg bij je domeinbeheerder (waar 11doublepass.nl staat, bijvoorbeeld Squarespace) een **CNAME**-record toe: naam `crm`, waarde `spelers-crm.pages.dev` (het adres uit stap 4).

Na een paar minuten tot een uur werkt `https://crm.11doublepass.nl`.
Elke wijziging in deze repository staat daarna automatisch binnen een minuut live.

### 4. Inloggen
Ga naar het adres, vul je e-mailadres in en klik op de inloglink in de mail. Je blijft daarna ingelogd.

**Tip voor de telefoon:** open je de mail in een andere app dan de browser, gebruik dan een code. Zet in Supabase bij **Authentication → Email Templates → Magic Link** de regel `Je code: {{ .Token }}` in de mail; die 6 cijfers vul je dan in op het inlogscherm.

## Team beheren
- Iemand toevoegen: voeg diegene toe aan `members` (SQL Editor of **Table Editor → members**) en nodig uit via **Authentication → Users**.
- Iemand alleen laten meekijken: zet `role` op `viewer`.
- Iemand verwijderen: verwijder de regel uit `members` (en eventueel de gebruiker bij Authentication).

## Goed om te weten (gratis plan)
- Supabase zet een gratis project op pauze als het een week niet gebruikt wordt. Je krijgt vooraf een mail; via het Supabase-dashboard zet je het weer aan.
- 500 MB database en 1 GB bestanden. Grote wedstrijdvideo's voeg je toe als link (YouTube, Wyscout, Drive).
- Er zijn geen automatische back-ups op het gratis plan. Maak af en toe een export via **Table Editor → docs → Export to CSV**.
