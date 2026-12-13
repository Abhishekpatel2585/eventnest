# EventNest — Event Ticket Booking System

EventNest is a full-stack Event Ticket Booking System built for the Incubyte TDD Assessment using **Django REST Framework + Simple JWT + MariaDB/MySQL (InnoDB)** on the backend and **React + Vite + Tailwind CSS** on the frontend.

## Features

- **JWT Authentication & Role-Based Access**: Register, login (username or email), password hashing via Django PBKDF2, protected API routes, and strict prevention of self-assigned `admin` roles.
- **Upcoming Events & Multi-Filter Search**: View upcoming events (excluding past events), search and combine filters by `name`, `venue`, `category`, `start_date`/`end_date`, and `min_price`/`max_price`.
- **Atomic Ticket Booking & Cancellation**:
  - Row-level locking (`select_for_update()`) inside `transaction.atomic()` prevents overbooking and duplicate cancellations under concurrent requests.
  - Strict positive-integer validation (`{"tickets": 2}`, `{"seats": 50}` — rejecting `0`, negatives, floats, and booleans).
  - Immutable `Decimal` unit price snapshot and server-calculated `total_price = unit_price × tickets`.
  - Owner-only single cancellation strictly before event start, restoring seats once and retaining booking history.
  - Historical booking protection returns `409 Conflict` when attempting to delete events with bookings.
- **Admin Event & Inventory Management**: Create/update/delete events (normalized trimmed/uppercase unique event codes, preserving seats when omitted on update) and atomically add seats.
- **UTC Storage & IST Display**: All timestamps are stored in UTC and displayed in `Asia/Kolkata` (`IST`) in the responsive SPA.

## Technology Stack

- **Backend**: Python 3.14, Django 6.1.4, Django REST Framework 3.18.3, Simple JWT 5.5.1, `django-cors-headers`, `mysqlclient`, MariaDB 10.11 / MySQL InnoDB, `pytest-django`, `pytest-cov`, `pytest-html`
- **Frontend**: React 19, Vite 7, Tailwind CSS 4, React Router 7, Axios, Lucide React, Poppins font, Vitest + React Testing Library + `@vitest/coverage-v8`

## Architecture & Data Model

```mermaid
erDiagram
    USER ||--o{ BOOKING : places
    EVENT ||--o{ BOOKING : receives
    USER {
        bigint id PK
        string username UK
        string email UK
        string role "user | admin"
    }
    EVENT {
        bigint id PK
        string code UK
        string name
        string venue
        string category
        datetime start_time "UTC"
        decimal ticket_price
        int seats_available ">= 0"
    }
    BOOKING {
        bigint id PK
        bigint user_id FK
        bigint event_id FK
        int tickets ">= 1"
        decimal unit_price
        decimal total_price
        datetime booked_at
        string status "confirmed | cancelled"
    }
```

```mermaid
sequenceDiagram
    participant Client as React SPA
    participant API as DRF View
    participant Svc as booking.services (atomic)
    participant DB as MariaDB/InnoDB

    Client->>API: POST /api/events/:id/book {"tickets": 2}
    API->>Svc: Validate positive int & auth user
    Svc->>DB: BEGIN + SELECT ... FOR UPDATE (Event)
    DB-->>Svc: Locked Event row
    Svc->>DB: Verify start_time > now & seats >= 2; decrement seats & insert Booking
    DB-->>Svc: COMMIT
    Svc-->>Client: 201 Created (unit_price snapshot + total_price)
```

## Local Setup

### Prerequisites

- Python 3.14+
- Node.js 24+ and npm 11+
- MariaDB 10.11+ (e.g., XAMPP) or MySQL 8.4+ with InnoDB enabled

### 1. Database Setup (MariaDB / MySQL)

Create dedicated databases (`eventnest` and an isolated `test_eventnest`) and a dedicated local account (do not use `root` for application runtime):

```sql
CREATE DATABASE IF NOT EXISTS eventnest CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE DATABASE IF NOT EXISTS test_eventnest CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS 'eventnest_app'@'127.0.0.1' IDENTIFIED BY 'YOUR_STRONG_PASSWORD';
CREATE USER IF NOT EXISTS 'eventnest_app'@'localhost' IDENTIFIED BY 'YOUR_STRONG_PASSWORD';
GRANT ALL PRIVILEGES ON eventnest.* TO 'eventnest_app'@'127.0.0.1';
GRANT ALL PRIVILEGES ON test_eventnest.* TO 'eventnest_app'@'127.0.0.1';
GRANT ALL PRIVILEGES ON eventnest.* TO 'eventnest_app'@'localhost';
GRANT ALL PRIVILEGES ON test_eventnest.* TO 'eventnest_app'@'localhost';
FLUSH PRIVILEGES;
```

### 2. Backend Installation & Environment

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env
```

Edit `backend/.env` using `backend/.env.example`:

| Variable | Description | Example |
|---|---|---|
| `DJANGO_SECRET_KEY` | Django cryptographic secret key | Long random string |
| `DJANGO_DEBUG` | Enable debug mode locally (`True`/`False`) | `False` |
| `DJANGO_ALLOWED_HOSTS` | Comma-separated allowed hosts | `localhost,127.0.0.1` |
| `CORS_ALLOWED_ORIGINS` | Allowed frontend origins | `http://localhost:5173,http://127.0.0.1:5173` |
| `DB_HOST` | Database host | `127.0.0.1` |
| `DB_PORT` | Database TCP port (`3306` XAMPP / `3307` MySQL 8) | `3306` |
| `DB_NAME` | Primary application database | `eventnest` |
| `TEST_DB_NAME` | Isolated test database (must differ from `DB_NAME`) | `test_eventnest` |
| `DB_USER` | Dedicated database user | `eventnest_app` |
| `DB_PASSWORD` | Password for `DB_USER` | Strong local password |
| `JWT_ACCESS_MINUTES` | Access token lifetime (minutes) | `30` |
| `JWT_REFRESH_DAYS` | Refresh token lifetime (days) | `1` |

Apply migrations and seed sample upcoming Gujarat events:

```powershell
.\.venv\Scripts\python.exe manage.py check
.\.venv\Scripts\python.exe manage.py migrate
.\.venv\Scripts\python.exe manage.py seed_events
```

### 3. Administrator Creation

Create an administrator securely via interactive prompt (or `EVENTNEST_ADMIN_PASSWORD` environment variable):

```powershell
.\.venv\Scripts\python.exe manage.py create_admin --username admin --email admin@eventnest.local
```

(Standard `python manage.py createsuperuser` is also supported because `User.is_admin_role` grants admin access to superusers.)

### 4. Frontend Installation

```powershell
cd frontend
npm install
```

### 5. Running Both Applications

- **Backend**:
  ```powershell
  cd backend
  .\.venv\Scripts\python.exe manage.py runserver 127.0.0.1:8000
  ```
- **Frontend**:
  ```powershell
  cd frontend
  npm run dev -- --host 127.0.0.1 --port 5173
  ```

Open `http://127.0.0.1:5173/` (Vite proxies `/api/*` to `http://127.0.0.1:8000`).

## API Endpoints (11 Exact Routes, No Redirects)

| Method | Path | Access | Purpose |
|---|---|---|---|
| `POST` | `/api/auth/register` | Public | Register standard user (`role` always `user`) & issue JWT |
| `POST` | `/api/auth/login` | Public | Authenticate by username or email & issue JWT |
| `GET` | `/api/events` | Authenticated | List upcoming events (`start_time > now`) |
| `GET` | `/api/events/search` | Authenticated | Filter by `name`, `venue`, `category`, `start_date`, `end_date`, `min_price`, `max_price` |
| `POST` | `/api/events` | Admin | Create event (normalizes unique `code` to trimmed uppercase) |
| `PUT` | `/api/events/:id` | Admin | Update event (allows unchanged `code`, preserves seats if omitted) |
| `DELETE` | `/api/events/:id` | Admin | Delete event without bookings (`409 Conflict` if bookings exist) |
| `POST` | `/api/events/:id/book` | Authenticated | Book `{"tickets": N}` atomically before start time |
| `POST` | `/api/events/:id/add-seats` | Admin | Atomically add `{"seats": N}` to available seats |
| `GET` | `/api/bookings/me` | Authenticated | View current user's booking history |
| `POST` | `/api/bookings/:id/cancel` | Owner | Cancel upcoming confirmed booking once and restore seats |

## Business Rules Enforced

- **Unique Event Codes**: Codes are trimmed and uppercased on create/update; duplicates are rejected (`400 Bad Request`). Unchanged code updates succeed.
- **Strict Ticket & Seat Validation**: Booking (`{"tickets": N}`) and seat additions (`{"seats": N}`) accept positive integers only (`>= 1`), rejecting `0`, negatives, fractions, and booleans without mutating seat counts.
- **Time Boundaries**: Past or already-started events cannot be booked (`start_time <= now` rejected) and cannot be cancelled once started.
- **Immutable Price Snapshots**: Each booking stores `unit_price` at booking time and server-computed `total_price = unit_price × tickets` (`Decimal`), immune to client payload tampering or later event price edits.
- **Owner-Only Single Cancellation**: Only the booking owner can view (`GET /api/bookings/me`) or cancel (`POST /api/bookings/:id/cancel`) once before start, restoring seats once and preserving cancelled history.
- **Historical Integrity**: Events with existing bookings return `409 Conflict` on `DELETE /api/events/:id`.

## Design Decisions & Assumptions

- **Exact Routes Without Redirects**: `APPEND_SLASH = False` and slashless URL definitions ensure HTTP clients never hit `301` trailing-slash redirects.
- **Database Isolation**: `config/settings.py` raises `ImproperlyConfigured` if `TEST_DB_NAME == DB_NAME`, and `conftest.py` asserts tests execute strictly against `test_eventnest`.
- **Stale Seat Overwrite Prevention**: `PUT /api/events/:id` acquires `select_for_update()` and makes `seats_available` optional so editing event details/price never clobbers concurrent bookings; seat additions use `/api/events/:id/add-seats`.
- **Money & Timezones**: Prices use `DecimalField` (`unit_price` snapshotted on `Booking`); timestamps are stored in UTC and formatted in `Asia/Kolkata` (`IST`) on the frontend.

## Known Limitations

- Single-node local development deployment (`runserver` + Vite dev server); production WSGI/ASGI serving (e.g., Gunicorn/Waitress) and static asset serving are not configured for deployment.
- No payment gateway integration (bookings confirm immediately upon atomic seat reservation).
- Initial admin accounts are provisioned securely via CLI (`create_admin` or `createsuperuser`) rather than self-registration.

## TDD Workflow & Automated Tests

Every frontend and backend feature followed **Red → Green** commit discipline (`test(...)` failing commit followed by `feat(...)` passing commit).

### Running Tests

- **Backend (`pytest` + coverage + HTML report)**:
  ```powershell
  cd backend
  .\.venv\Scripts\python.exe -m pytest --cov=. --cov-report=html:../reports/backend-coverage --cov-report=term-missing --html=../reports/backend-tests.html --self-contained-html
  ```
- **Frontend (`vitest` + v8 coverage + production build)**:
  ```powershell
  cd frontend
  npm run test:coverage
  npm run build
  ```

### Latest Observed Test Results

- **Backend (`pytest`)**: **25 passed, 0 failed, 0 skipped** (including 5 multi-connection MariaDB/InnoDB concurrency & rollback tests and the `TEST101` E2E sequence); **91% statement coverage** across `users`, `events`, `bookings`, and `config`.
  - Report: [Backend Test Report](reports/backend-tests.html) | [Backend Coverage](reports/backend-coverage/index.html)
- **Frontend (`vitest`)**: **17 passed, 0 failed, 0 skipped** across 5 test suites (`auth`, `events`, `booking`, `myBookings`, `admin`); **93.18% statement coverage**; `vite build` passes cleanly.
  - Report: [Frontend Test Results (JSON)](reports/frontend-tests.json) | [Frontend Coverage](reports/frontend-coverage/index.html)

## Screenshots

- **Upcoming Events Dashboard (Desktop 1440px)**:
  ![Dashboard Desktop](screenshots/dashboard-desktop.png)
- **Booking Modal with Live Total**:
  ![Booking Modal](screenshots/booking-modal.png)
- **My Bookings & Conditional Cancellation**:
  ![My Bookings](screenshots/my-bookings.png)
- **Admin Manage Events & Add Seats**:
  ![Admin Events](screenshots/admin-events.png)
- **Upcoming Events Dashboard (Mobile 375px)**:
  ![Dashboard Mobile](screenshots/dashboard-mobile.png)

## My AI Usage

- **Tools Used**:
  - **ChatGPT**: Used during initial pre-implementation planning to structure the local setup checklist and assessment requirements breakdown.
  - **Antigravity**: Used in the local workspace for TDD test authoring, Django/DRF/MariaDB backend and React/Vite/Tailwind frontend implementation, live browser verification, and documentation.
- **How AI Assisted**:
  - Drafted focused Red tests before each feature, implemented Django models/services with `select_for_update()` locking and React components with Vitest coverage, and diagnosed local environment issues (MySQL 8.0 port `3307` vs XAMPP MariaDB 10.11 port `3306`, `LoginPage` navigation race condition, and tablet pill wrapping).
  - All AI-assisted commits carry `Co-authored-by: Antigravity <AI@users.noreply.github.com>` trailers; original session transcripts belong in `prompts/`.
- **Personal Reflection**:
  - `[TODO — Abhishek: Add your genuine personal reflection here on how using AI tools impacted your learning, debugging, and TDD workflow before final submission.]`
