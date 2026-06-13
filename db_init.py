import sqlite3
import os

DB_PATH = 'leadflow.db'

def init_db(db_path=DB_PATH):
    print(f"Initializing SQLite database at {db_path}...")
    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()

    # Enable foreign keys
    cursor.execute("PRAGMA foreign_keys = ON;")

    # Create Exhibitions Table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS exhibitions (
        id TEXT PRIMARY KEY,
        name TEXT UNIQUE,
        location TEXT,
        date_range TEXT,
        total_leads INTEGER,
        quality INTEGER,
        status TEXT
    );
    """)

    # Create Agents Table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS agents (
        id TEXT PRIMARY KEY,
        name TEXT,
        role TEXT,
        leads INTEGER,
        avatar TEXT
    );
    """)

    # Create Leads Table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS leads (
        id TEXT PRIMARY KEY,
        name TEXT,
        email TEXT,
        company TEXT,
        job_title TEXT,
        phone TEXT,
        source_exhibition TEXT,
        status TEXT,
        assigned_agent_id TEXT,
        last_activity TEXT,
        engagement_score INTEGER,
        region TEXT,
        lead_source TEXT,
        lead_budget TEXT,
        priority TEXT,
        social_links TEXT,
        scanned_card_path TEXT,
        FOREIGN KEY(assigned_agent_id) REFERENCES agents(id),
        FOREIGN KEY(source_exhibition) REFERENCES exhibitions(name) ON DELETE SET NULL
    );
    """)

    # Create Notes Table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS notes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        lead_id TEXT,
        date TEXT,
        title TEXT,
        body TEXT,
        FOREIGN KEY(lead_id) REFERENCES leads(id) ON DELETE CASCADE
    );
    """)

    # Create Notifications Table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS notifications (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        type TEXT,
        message TEXT,
        date TEXT,
        read INTEGER DEFAULT 0
    );
    """)

    # Create User Settings Table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS user_settings (
        key TEXT PRIMARY KEY,
        value TEXT
    );
    """)

    conn.commit()

    # Seed data if empty
    # Seed Exhibitions
    cursor.execute("SELECT COUNT(*) FROM exhibitions;")
    if cursor.fetchone()[0] == 0:
        print("Seeding exhibitions...")
        exhibitions_data = [
            ("ex-1", "Design Expo 2024", "Milan, Italy", "May 12 - May 15", 1204, 3, "ACTIVE"),
            ("ex-2", "Global Tech Summit", "San Francisco, USA", "Apr 20 - Apr 22", 856, 4, "ARCHIVED"),
            ("ex-3", "MedTech Innovations", "Berlin, Germany", "Mar 15 - Mar 18", 422, 2, "ARCHIVED"),
            ("ex-4", "CES 2024", "Las Vegas, USA", "Jan 09 - Jan 12", 247, 5, "ARCHIVED"),
            ("ex-5", "TechExpo London", "London, UK", "Jun 01 - Jun 03", 50, 4, "ACTIVE"),
            ("ex-6", "Web Summit", "Lisbon, Portugal", "Nov 11 - Nov 14", 80, 3, "ACTIVE")
        ]
        cursor.executemany("INSERT INTO exhibitions VALUES (?, ?, ?, ?, ?, ?, ?);", exhibitions_data)

    # Seed Agents
    cursor.execute("SELECT COUNT(*) FROM agents;")
    if cursor.fetchone()[0] == 0:
        print("Seeding agents...")
        agents_data = [
            ("ag-1", "Sarah Johnson", "Lead Architect", 428, "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?q=80&w=128&auto=format&fit=crop"),
            ("ag-2", "Michael Chen", "Strategic Sales", 384, "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?q=80&w=128&auto=format&fit=crop"),
            ("ag-3", "Lisa Wang", "Operations Lead", 312, "https://images.unsplash.com/photo-1580489944761-15a19d654956?q=80&w=128&auto=format&fit=crop"),
            ("ag-4", "Elena Vance", "Senior Account Exec", 180, "https://images.unsplash.com/photo-1544005313-94ddf0286df2?q=80&w=128&auto=format&fit=crop")
        ]
        cursor.executemany("INSERT INTO agents VALUES (?, ?, ?, ?, ?);", agents_data)

    # Seed Leads
    cursor.execute("SELECT COUNT(*) FROM leads;")
    if cursor.fetchone()[0] == 0:
        print("Seeding leads...")
        leads_data = [
            ("ld-1", "Sarah Johnson", "sarah.j@outlook.com", "Nexus Systems", "Senior Cloud Architect", "+1 (555) 321-4567", "CES 2024", "QUALIFIED", "ag-2", "2 hours ago", 85, "North America", "Trade Show", "$100,000+", "HIGH", "linkedin.com/in/sarah-johnson-nexus", "assets/business_card_mock.svg"),
            ("ld-2", "David Rodriguez", "david.r@techcorp.io", "CloudCore Inc", "CTO", "+1 (555) 789-0123", "Web Summit", "NEW", "ag-4", "Yesterday", 60, "North America", "Direct Scan", "$50,000 - $100,000", "MEDIUM", "linkedin.com/in/david-rod-cloudcore", None),
            ("ld-3", "Jennifer Kim", "jenn.kim@global.com", "Starlight Ventures", "VP of Product", "+44 20 7946 0958", "TechExpo London", "CONTACTED", "ag-3", "3 days ago", 45, "Europe", "Exhibition Booth", "$25,000 - $50,000", "LOW", "", None),
            ("ld-4", "Michael Thompson", "m.thompson@prime.uk", "Prime Logistics", "Logistics Director", "+44 1632 960085", "CES 2024", "QUALIFIED", "ag-2", "4 days ago", 90, "Europe", "Exhibition Booth", "$100,000+", "HIGH", "linkedin.com/in/mthompson-prime", None)
        ]
        cursor.executemany("INSERT INTO leads VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);", leads_data)

    # Seed Notes
    cursor.execute("SELECT COUNT(*) FROM notes;")
    if cursor.fetchone()[0] == 0:
        print("Seeding notes...")
        notes_data = [
            (None, "ld-1", "2026-05-12 10:45 AM", "Initial Booth Scan", "Met at the booth during TechExpo. Interested in enterprise CRM integration and cloud migration strategies. Requested detailed spec sheet."),
            (None, "ld-1", "2026-05-14 02:30 PM", "Follow-up Email", "Sent the whitepaper on security protocols as requested. High intent lead, needs to align internally before scheduling a pilot demo next month."),
            (None, "ld-2", "2026-06-12 04:15 PM", "Brief Chat at Panel", "Caught up after the Cloud Infrastructure panel. Very interested in our database sync capability."),
            (None, "ld-3", "2026-06-10 11:30 AM", "Booth Discussion", "Expressed interest in localization tools. Requested a follow-up call after summer break."),
            (None, "ld-4", "2026-06-08 09:00 AM", "Introductory Meeting", "Spoke about tracking integrations. Highly interested in immediate deployment. Scheduled follow-up next week.")
        ]
        cursor.executemany("INSERT INTO notes VALUES (?, ?, ?, ?, ?);", notes_data)

    # Seed Notifications
    cursor.execute("SELECT COUNT(*) FROM notifications;")
    if cursor.fetchone()[0] == 0:
        print("Seeding notifications...")
        notifications_data = [
            (None, "success", "AI Card OCR extracted lead 'Jonathan Ive' at 98% confidence score.", "10 mins ago", 0),
            (None, "warning", "Follow-up due: 12 pending leads require urgent follow-up action.", "1 hour ago", 0),
            (None, "info", "New lead assignment: 'David Rodriguez' assigned to Elena Vance.", "4 hours ago", 0),
            (None, "info", "System Sync: Successfully connected to Salesforce Enterprise endpoint.", "1 day ago", 1)
        ]
        cursor.executemany("INSERT INTO notifications VALUES (?, ?, ?, ?, ?);", notifications_data)

    # Seed Settings
    cursor.execute("SELECT COUNT(*) FROM user_settings;")
    if cursor.fetchone()[0] == 0:
        print("Seeding user settings...")
        settings_data = [
            ("displayName", "Johan Admin"),
            ("email", "j.admin@leadflowpro.com"),
            ("role", "Global Manager"),
            ("autoSave", "true"),
            ("confidenceThreshold", "true"),
            ("contactEnrichment", "false")
        ]
        cursor.executemany("INSERT INTO user_settings VALUES (?, ?);", settings_data)

    conn.commit()
    conn.close()
    print("Database initialisation and seeding complete!")

if __name__ == '__main__':
    # Delete database to ensure clean re-run of seeds
    if os.path.exists(DB_PATH):
        os.remove(DB_PATH)
    init_db()
