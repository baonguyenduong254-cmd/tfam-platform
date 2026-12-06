CREATE TABLE IF NOT EXISTS chapter_ratings (chapter_id TEXT NOT NULL, visitor_hash TEXT NOT NULL, account_id TEXT, rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5), updated_at INTEGER NOT NULL, PRIMARY KEY(chapter_id, visitor_hash));
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS newsletter_subscribers (id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT NOT NULL UNIQUE, source TEXT NOT NULL DEFAULT 'reader', created_at INTEGER NOT NULL);
