
# Redesign Library Documents to Show Event Materials

## Overview
Transform the Library Documents tab from an orphaned document storage system into a useful aggregated view of all materials uploaded to events across the organization.

## Current Problem
- The Documents page uploads to a standalone `documents` storage bucket
- These files have no relationship to events, questions, or any workflow
- Actual document management happens in events (stored in `event_materials` table + `decks` bucket)
- Users get confused because there are two separate document upload locations

## Solution
Replace the standalone upload functionality with an aggregated view of all event materials from across the organization, with useful filtering and navigation.

---

## Changes

### 1. Rewrite DocumentsPage.tsx

**Remove:**
- Standalone upload button (materials should be uploaded in event context)
- Query to `documents` storage bucket

**Add:**
- Query to `event_materials` table joined with `events` to get all materials across org
- Filter by event name
- Filter by file type (PDF, PPT, DOCX, etc.)
- Sort by date (newest first)
- Each document card shows:
  - File name
  - Associated event name (clickable to navigate to event)
  - Upload date
  - File type icon
- Click on document to navigate to its parent event detail page

### 2. Update LibraryPage.tsx Description
- Change description from "Manage your Q&A bank, personas, and documents" to "Browse Q&A bank, personas, and event documents"

### 3. Update Empty State
- If no event materials exist, show helpful message directing users to create events and upload materials there

---

## Technical Details

### Data Query (DocumentsPage.tsx)
```text
┌──────────────────────────────────────────────────────────────┐
│ Query: event_materials with events join                      │
├──────────────────────────────────────────────────────────────┤
│ SELECT event_materials.*, events.title, events.id           │
│ FROM event_materials                                         │
│ JOIN events ON events.id = event_materials.event_id          │
│ WHERE events.organization_id = user_org_id                   │
│ ORDER BY event_materials.created_at DESC                     │
└──────────────────────────────────────────────────────────────┘
```

### UI Components
- Search input (filters by file name)
- Event filter dropdown (shows unique events)
- File type filter (PDF, PPT, DOC, etc.)
- Document cards in grid layout with:
  - File icon based on type
  - File name
  - Event name as subtitle (clickable)
  - Upload date
  - File size

### File Changes
| File | Action |
|------|--------|
| `src/pages/ir/DocumentsPage.tsx` | Rewrite to show event materials |
| `src/pages/ir/LibraryPage.tsx` | Update description text |

---

## User Workflow After Change

1. User goes to Library → Documents
2. Sees all materials uploaded across all events in their org
3. Can search/filter to find specific documents
4. Click on event name to jump to that event's detail page
5. To upload new materials, user goes to specific event and uploads there

This creates a clear separation: Events own the materials, Library provides a cross-event search/browse view.
