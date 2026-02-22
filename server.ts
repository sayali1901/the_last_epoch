import express from "express";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const db = new Database("planning.db");

// Initialize database
db.exec(`
  CREATE TABLE IF NOT EXISTS planning_applications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    council TEXT,
    proposal TEXT,
    decision TEXT, -- 'Approved' or 'Refused'
    embedding BLOB
  );
`);

// Helper to seed some data if empty
const rowCount = db.prepare("SELECT COUNT(*) as count FROM planning_applications").get() as { count: number };
if (rowCount.count === 0) {
  const seedData = [
    { council: "Waltham Forest", proposal: "Conversion of ground floor retail unit into a late-night hot food takeaway with a new rear extraction flue.", decision: "Refused" },
    { council: "Waltham Forest", proposal: "Erection of a two-story side extension to provide additional residential accommodation.", decision: "Approved" },
    { council: "Waltham Forest", proposal: "Change of use from office (Class E) to residential (Class C3) to provide 4 self-contained flats.", decision: "Refused" },
    { council: "Camden", proposal: "Installation of new shopfront and internal alterations to existing restaurant.", decision: "Approved" },
    { council: "Camden", proposal: "Demolition of existing garage and erection of a new 3-bedroom dwelling.", decision: "Refused" },
    { council: "Westminster", proposal: "Use of the public highway for the placing of 4 tables and 8 chairs in connection with the existing ground floor unit.", decision: "Approved" },
  ];

  const insert = db.prepare("INSERT INTO planning_applications (council, proposal, decision) VALUES (?, ?, ?)");
  for (const item of seedData) {
    insert.run(item.council, item.proposal, item.decision);
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '50mb' }));

  const PORT = 3000;

  // API Routes
  app.get("/api/precedents", (req, res) => {
    const { council, decision } = req.query;
    let query = "SELECT id, council, proposal, decision FROM planning_applications WHERE 1=1";
    const params: any[] = [];

    if (council) {
      query += " AND council = ?";
      params.push(council);
    }
    if (decision) {
      query += " AND decision = ?";
      params.push(decision);
    }

    const results = db.prepare(query).all(...params);
    res.json(results);
  });

  // Simple keyword-based search for RAG context in this demo
  // In a real app, we'd use vector similarity
  app.get("/api/search", (req, res) => {
    const { q, council, decision } = req.query;
    let query = "SELECT proposal, decision FROM planning_applications WHERE 1=1";
    const params: any[] = [];

    if (council) {
      query += " AND council = ?";
      params.push(council);
    }
    if (decision) {
      query += " AND decision = ?";
      params.push(decision);
    }
    if (q) {
      // Very basic keyword matching for the demo
      const keywords = (q as string).split(' ').filter(k => k.length > 3);
      if (keywords.length > 0) {
        query += " AND (" + keywords.map(() => "proposal LIKE ?").join(" OR ") + ")";
        keywords.forEach(k => params.push(`%${k}%`));
      }
    }

    query += " LIMIT 5";
    const results = db.prepare(query).all(...params);
    res.json(results);
  });

  app.post("/api/ingest", (req, res) => {
    const { data } = req.body; // Array of { council, proposal, decision }
    const insert = db.prepare("INSERT INTO planning_applications (council, proposal, decision) VALUES (?, ?, ?)");
    const insertMany = db.transaction((items) => {
      for (const item of items) insert.run(item.council, item.proposal, item.decision);
    });
    
    try {
      insertMany(data);
      res.json({ success: true, count: data.length });
    } catch (e) {
      res.status(500).json({ error: (e as Error).message });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
