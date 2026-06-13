from flask import Flask, send_from_directory, request, jsonify, Response
import sqlite3
import os
import csv
import io
import time
from db_init import init_db

app = Flask(__name__, static_folder='.', static_url_path='')
DB_PATH = 'leadflow.db'

@app.after_request
def add_cors_headers(response):
    response.headers['Access-Control-Allow-Origin'] = '*'
    response.headers['Access-Control-Allow-Headers'] = 'Content-Type, Authorization'
    response.headers['Access-Control-Allow-Methods'] = 'GET, POST, PUT, DELETE, OPTIONS'
    return response

# Make sure database is initialized on startup
if not os.path.exists(DB_PATH):
    init_db(DB_PATH)

def get_db_connection():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn

# Static File Routes
@app.route('/')
def index():
    return send_from_directory('.', 'index.html')

@app.route('/<path:path>')
def serve_static(path):
    return send_from_directory('.', path)

# REST API ENDPOINTS

# 1. GET ALL EXHIBITIONS
@app.route('/api/exhibitions', methods=['GET'])
def get_exhibitions():
    try:
        conn = get_db_connection()
        rows = conn.execute("SELECT * FROM exhibitions ORDER BY status ASC, name ASC;").fetchall()
        conn.close()
        return jsonify([dict(r) for r in rows]), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# 2. CREATE NEW EXHIBITION
@app.route('/api/exhibitions', methods=['POST'])
def create_exhibition():
    try:
        data = request.get_json()
        if not data or not data.get('name') or not data.get('location'):
            return jsonify({"error": "Missing required fields (name, location)"}), 400

        exh_id = f"ex-{int(time.time())}"
        name = data.get('name')
        location = data.get('location')
        date_range = data.get('dateRange', '')
        quality = int(data.get('quality', 3))
        status = data.get('status', 'ACTIVE')

        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("""
        INSERT INTO exhibitions (id, name, location, date_range, total_leads, quality, status)
        VALUES (?, ?, ?, ?, 0, ?, ?);
        """, (exh_id, name, location, date_range, quality, status))
        conn.commit()
        conn.close()

        return jsonify({"message": "Exhibition created successfully", "exhibitionId": exh_id}), 201
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# 3. GET ALL AGENTS
@app.route('/api/agents', methods=['GET'])
def get_agents():
    try:
        conn = get_db_connection()
        rows = conn.execute("SELECT * FROM agents ORDER BY name ASC;").fetchall()
        conn.close()
        return jsonify([dict(r) for r in rows]), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# 4. GET LEADS (WITH FILTERS, SEARCH, SORTING & PAGINATION)
@app.route('/api/leads', methods=['GET'])
def get_leads():
    try:
        search = request.args.get('search', '').strip()
        exhibition = request.args.get('exhibition', 'all').strip()
        status = request.args.get('status', 'all').strip()
        recent = request.args.get('recent', 'false').lower() == 'true'
        
        limit = request.args.get('limit', type=int)
        offset = request.args.get('offset', type=int)

        conn = get_db_connection()

        # Build SQL Query dynamically
        query_parts = ["SELECT * FROM leads WHERE 1=1"]
        params = []

        if search:
            query_parts.append("AND (name LIKE ? OR company LIKE ? OR email LIKE ?)")
            search_param = f"%{search}%"
            params.extend([search_param, search_param, search_param])

        if exhibition != 'all':
            query_parts.append("AND source_exhibition = ?")
            params.append(exhibition)

        if status != 'all':
            query_parts.append("AND status = ?")
            params.append(status)

        # Count total matches before pagination limits
        count_query = "SELECT COUNT(*) FROM (" + " ".join(query_parts) + ")"
        total_count = conn.execute(count_query, params).fetchone()[0]

        # Sorting
        if recent:
            # Sort by newest entries first (simulate recent activity view)
            query_parts.append("ORDER BY id DESC")
        else:
            query_parts.append("ORDER BY name ASC")

        # Also send statistics counts
        stats = get_leads_statistics()

        # If limit is 0, skip the main query and return only stats
        if limit is not None and limit == 0:
            conn.close()
            return jsonify({
                "leads": [],
                "totalCount": total_count,
                "stats": stats
            }), 200

        # Pagination limits
        if limit is not None:
            query_parts.append("LIMIT ?")
            params.append(limit)
            if offset is not None:
                query_parts.append("OFFSET ?")
                params.append(offset)

        full_query = " ".join(query_parts)
        rows = conn.execute(full_query, params).fetchall()
        conn.close()

        leads_list = [dict(r) for r in rows]

        return jsonify({
            "leads": leads_list,
            "totalCount": total_count,
            "stats": stats
        }), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

def get_leads_statistics():
    conn = get_db_connection()
    total_leads = conn.execute("SELECT COUNT(*) FROM leads;").fetchone()[0]
    active_leads = conn.execute("SELECT COUNT(*) FROM leads WHERE status IN ('NEW', 'CONTACTED');").fetchone()[0]
    qualified_leads = conn.execute("SELECT COUNT(*) FROM leads WHERE status = 'QUALIFIED';").fetchone()[0]
    pending_leads = conn.execute("SELECT COUNT(*) FROM leads WHERE priority = 'HIGH' AND status != 'UNQUALIFIED';").fetchone()[0]
    exh_total_leads = conn.execute("SELECT SUM(total_leads) FROM exhibitions;").fetchone()[0] or 0
    conn.close()
    return {
        "totalLeads": total_leads,
        "activeLeads": active_leads,
        "qualifiedLeads": qualified_leads,
        "pendingLeads": pending_leads,
        "exhTotalLeads": exh_total_leads
    }

# 5. GET A SINGLE LEAD DETAILS (WITH NOTES)
@app.route('/api/leads/<lead_id>', methods=['GET'])
def get_lead_details(lead_id):
    try:
        conn = get_db_connection()
        lead_row = conn.execute("SELECT * FROM leads WHERE id = ?;", (lead_id,)).fetchone()
        
        if not lead_row:
            conn.close()
            return jsonify({"error": "Lead not found"}), 404
            
        note_rows = conn.execute("SELECT * FROM notes WHERE lead_id = ? ORDER BY id DESC;", (lead_id,)).fetchall()
        conn.close()

        lead_data = dict(lead_row)
        notes_data = [dict(n) for n in note_rows]

        return jsonify({
            "lead": lead_data,
            "notes": notes_data
        }), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# 6. POST NEW LEAD
@app.route('/api/leads', methods=['POST'])
def create_lead():
    try:
        data = request.get_json()
        if not data or not data.get('name') or not data.get('company') or not data.get('email'):
            return jsonify({"error": "Missing required fields (name, company, email)"}), 400

        lead_id = data.get('id')
        name = data.get('name')
        email = data.get('email')
        company = data.get('company')
        job_title = data.get('jobTitle', 'Representative')
        phone = data.get('phone', '')
        source_exhibition = data.get('sourceExhibition', 'Exhibition Booth')
        status = data.get('status', 'NEW')
        assigned_agent_id = data.get('assignedAgentId')
        last_activity = data.get('lastActivity', 'Just now')
        engagement_score = data.get('engagementScore', 50)
        region = data.get('region', 'North America')
        lead_source = data.get('leadSource', 'Exhibition Booth')
        lead_budget = data.get('leadBudget', '')
        priority = data.get('priority', 'MEDIUM')
        social_links = data.get('socialLinks', '')
        scanned_card_path = data.get('scannedCardPath')

        conn = get_db_connection()
        
        # Validate or select default agent if none
        if not assigned_agent_id:
            first_agent = conn.execute("SELECT id FROM agents LIMIT 1;").fetchone()
            assigned_agent_id = first_agent['id'] if first_agent else 'ag-1'

        cursor = conn.cursor()
        cursor.execute("""
        INSERT INTO leads (
            id, name, email, company, job_title, phone, source_exhibition, status, 
            assigned_agent_id, last_activity, engagement_score, region, lead_source, 
            lead_budget, priority, social_links, scanned_card_path
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
        """, (
            lead_id, name, email, company, job_title, phone, source_exhibition, status,
            assigned_agent_id, last_activity, engagement_score, region, lead_source,
            lead_budget, priority, social_links, scanned_card_path
        ))

        # Add initial note if provided
        initial_note = data.get('initialNote')
        if initial_note:
            cursor.execute("""
            INSERT INTO notes (lead_id, date, title, body)
            VALUES (?, datetime('now', 'localtime'), ?, ?);
            """, (lead_id, "Initial Contact Note", initial_note))

        # Increment exhibition total leads
        cursor.execute("""
        UPDATE exhibitions SET total_leads = total_leads + 1 WHERE name = ?;
        """, (source_exhibition,))

        # Create alert notification
        cursor.execute("""
        INSERT INTO notifications (type, message, date, read)
        VALUES (?, ?, 'Just now', 0);
        """, ("success", f"AI Card OCR extracted lead '{name}' at 98% confidence score.",))

        conn.commit()
        conn.close()

        return jsonify({"message": "Lead created successfully", "leadId": lead_id}), 201
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# 7. PUT UPDATE LEAD
@app.route('/api/leads/<lead_id>', methods=['PUT'])
def update_lead(lead_id):
    try:
        data = request.get_json()
        if not data:
            return jsonify({"error": "No update data provided"}), 400

        name = data.get('name')
        company = data.get('company')
        job_title = data.get('jobTitle')
        email = data.get('email')
        phone = data.get('phone')
        region = data.get('region')
        lead_source = data.get('leadSource')
        source_exhibition = data.get('sourceExhibition')
        lead_budget = data.get('leadBudget')
        priority = data.get('priority')
        social_links = data.get('socialLinks')
        status = data.get('status')
        assigned_agent_id = data.get('assignedAgentId')

        conn = get_db_connection()
        cursor = conn.cursor()

        # Build update query dynamically
        update_fields = []
        params = []

        fields_map = {
            'name': name,
            'company': company,
            'job_title': job_title,
            'email': email,
            'phone': phone,
            'region': region,
            'lead_source': lead_source,
            'source_exhibition': source_exhibition,
            'lead_budget': lead_budget,
            'priority': priority,
            'social_links': social_links,
            'status': status,
            'assigned_agent_id': assigned_agent_id
        }

        for col, val in fields_map.items():
            if val is not None:
                update_fields.append(f"{col} = ?")
                params.append(val)

        if not update_fields:
            conn.close()
            return jsonify({"error": "No fields to update"}), 400

        update_fields.append("last_activity = 'Just now'")
        params.append(lead_id)
        
        update_query = f"UPDATE leads SET {', '.join(update_fields)} WHERE id = ?;"
        cursor.execute(update_query, params)
        conn.commit()
        conn.close()

        return jsonify({"message": "Lead updated successfully"}), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# 8. DELETE A LEAD
@app.route('/api/leads/<lead_id>', methods=['DELETE'])
def delete_lead(lead_id):
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        
        # Get source exhibition to decrement lead count
        lead_row = cursor.execute("SELECT source_exhibition FROM leads WHERE id = ?;", (lead_id,)).fetchone()
        
        if not lead_row:
            conn.close()
            return jsonify({"error": "Lead not found"}), 404
            
        source_exhibition = lead_row['source_exhibition']

        cursor.execute("DELETE FROM leads WHERE id = ?;", (lead_id,))

        # Decrement exhibition count
        if source_exhibition:
            cursor.execute("""
            UPDATE exhibitions SET total_leads = MAX(0, total_leads - 1) WHERE name = ?;
            """, (source_exhibition,))

        conn.commit()
        conn.close()

        return jsonify({"message": "Lead deleted successfully"}), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# 9. POST NEW NOTE FOR LEAD
@app.route('/api/leads/<lead_id>/notes', methods=['POST'])
def add_lead_note(lead_id):
    try:
        data = request.get_json()
        if not data or not data.get('body'):
            return jsonify({"error": "Note body is required"}), 400

        title = data.get('title', 'Interaction Update')
        body = data.get('body')
        date_str = data.get('date')

        conn = get_db_connection()
        cursor = conn.cursor()

        # Verify lead exists
        lead_exists = cursor.execute("SELECT name FROM leads WHERE id = ?;", (lead_id,)).fetchone()
        if not lead_exists:
            conn.close()
            return jsonify({"error": "Lead not found"}), 404

        if date_str:
            cursor.execute("""
            INSERT INTO notes (lead_id, date, title, body) VALUES (?, ?, ?, ?);
            """, (lead_id, date_str, title, body))
        else:
            cursor.execute("""
            INSERT INTO notes (lead_id, date, title, body) VALUES (?, datetime('now', 'localtime'), ?, ?);
            """, (lead_id, title, body))

        cursor.execute("UPDATE leads SET last_activity = 'Just now' WHERE id = ?;", (lead_id,))
        conn.commit()
        conn.close()

        return jsonify({"message": "Note added successfully"}), 201
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# 10. GET NOTIFICATIONS
@app.route('/api/notifications', methods=['GET'])
def get_notifications():
    try:
        conn = get_db_connection()
        rows = conn.execute("SELECT * FROM notifications ORDER BY id DESC;").fetchall()
        conn.close()
        return jsonify([dict(r) for r in rows]), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# 11. POST NOTIFICATIONS READ
@app.route('/api/notifications/read', methods=['POST'])
def read_notifications():
    try:
        conn = get_db_connection()
        conn.execute("UPDATE notifications SET read = 1;")
        conn.commit()
        conn.close()
        return jsonify({"message": "Notifications marked as read"}), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# 12. DELETE A NOTIFICATION
@app.route('/api/notifications/<int:notification_id>', methods=['DELETE'])
def delete_notification(notification_id):
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("DELETE FROM notifications WHERE id = ?;", (notification_id,))
        if cursor.rowcount == 0:
            conn.close()
            return jsonify({"error": "Notification not found"}), 404
        conn.commit()
        conn.close()
        return jsonify({"message": "Notification deleted successfully"}), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# 13. GET PROFILE SETTINGS
@app.route('/api/settings/profile', methods=['GET'])
def get_profile_settings():
    try:
        conn = get_db_connection()
        rows = conn.execute("SELECT * FROM user_settings;").fetchall()
        conn.close()
        settings_dict = {r['key']: r['value'] for r in rows}
        return jsonify(settings_dict), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# 13. POST PROFILE SETTINGS SAVE
@app.route('/api/settings/profile', methods=['POST'])
def save_profile_settings():
    try:
        data = request.get_json()
        if not data:
            return jsonify({"error": "No data provided"}), 400

        conn = get_db_connection()
        cursor = conn.cursor()
        for key, val in data.items():
            cursor.execute("""
            INSERT INTO user_settings (key, value) VALUES (?, ?)
            ON CONFLICT(key) DO UPDATE SET value = excluded.value;
            """, (key, str(val)))
        conn.commit()
        conn.close()
        return jsonify({"message": "Settings saved successfully"}), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# 14. EXPORT LEADS TO CSV
@app.route('/api/leads/export')
def export_leads():
    try:
        search = request.args.get('search', '').strip()
        exhibition = request.args.get('exhibition', 'all').strip()
        status = request.args.get('status', 'all').strip()

        conn = get_db_connection()
        query_parts = ["SELECT * FROM leads WHERE 1=1"]
        params = []
        if search:
            query_parts.append("AND (name LIKE ? OR company LIKE ? OR email LIKE ?)")
            search_param = f"%{search}%"
            params.extend([search_param, search_param, search_param])
        if exhibition != 'all':
            query_parts.append("AND source_exhibition = ?")
            params.append(exhibition)
        if status != 'all':
            query_parts.append("AND status = ?")
            params.append(status)

        query = " ".join(query_parts)
        rows = conn.execute(query, params).fetchall()
        conn.close()

        si = io.StringIO()
        cw = csv.writer(si)
        cw.writerow(['Lead ID', 'Name', 'Email', 'Company', 'Job Title', 'Phone', 'Exhibition', 'Status', 'Last Activity', 'Engagement Score', 'Region', 'Source', 'Budget', 'Priority', 'Social Link'])
        for r in rows:
            cw.writerow([
                r['id'], r['name'], r['email'], r['company'], r['job_title'], r['phone'], 
                r['source_exhibition'], r['status'], r['last_activity'], r['engagement_score'], 
                r['region'], r['lead_source'], r['lead_budget'], r['priority'], r['social_links']
            ])

        response = Response(si.getvalue(), mimetype='text/csv')
        response.headers['Content-Disposition'] = 'attachment; filename=leads_export.csv'
        return response
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# 15. EXPORT EXHIBITIONS TO CSV
@app.route('/api/exhibitions/export')
def export_exhibitions():
    try:
        conn = get_db_connection()
        rows = conn.execute("SELECT * FROM exhibitions;").fetchall()
        conn.close()

        si = io.StringIO()
        cw = csv.writer(si)
        cw.writerow(['ID', 'Name', 'Location', 'Date Range', 'Total Leads', 'Quality Score', 'Status'])
        for r in rows:
            cw.writerow([
                r['id'], r['name'], r['location'], r['date_range'], r['total_leads'], r['quality'], r['status']
            ])

        response = Response(si.getvalue(), mimetype='text/csv')
        response.headers['Content-Disposition'] = 'attachment; filename=exhibitions_export.csv'
        return response
    except Exception as e:
        return jsonify({"error": str(e)}), 500

if __name__ == '__main__':
    print("Starting LeadFlow Pro local Flask server with full SQL integrations...")
    app.run(host='0.0.0.0', port=8000, debug=True)
