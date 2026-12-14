# Ajinkyatara Chashak — Mallakhamb Competition Manager

A starter full-stack web app with public team/athlete listings and rankings, plus organizer and judge access.

## Features
- Public competition homepage, team directory, athlete directory and results.
- Organizer: register/delete teams and athletes.
- Judge or organizer: enter/update athlete scores.
- Automatic individual rankings and team totals.
- Data is stored in `data.json` on the server.

## Requirements
Install Node.js (LTS) on your computer.

## Run locally
1. Extract the ZIP.
2. Open the extracted `ajinkyatara-chashak` folder in VS Code.
3. Open Terminal in VS Code.
4. Run `npm install`
5. Copy `.env.example` to `.env` and change the passwords and session secret.
6. Run `npm start`
7. Open `http://localhost:3000`

If you do not create a `.env` file, the development defaults are:
- Organizer password: `admin123`
- Judge password: `judge123`

Change these before any real use. Do not publish a live competition system with the demo passwords.

## How scoring works in this starter
Each athlete has three score components:
- Execution: 0–10
- Difficulty: 0–10
- Presentation: 0–10

Total = sum of the three components (maximum 30). Saving another score for the same athlete updates their previous score.

**Important:** Confirm the official score sheet and tie-break rules with the competition organisers before using this for an actual event. The scoring formula is configurable in `server.js`.

## Important limitations before a real event
This is a learning/MVP version, not a hardened production system. It currently uses a simple JSON file, one shared organizer password and one shared judge password. It does not yet have separate judge accounts, audit history, backups, CSV/PDF exports, age-group divisions, multiple rounds, protest/appeal handling, or a formal tie-break rule. Use HTTPS and proper deployment/security configuration before putting real participant data online. Back up `data.json` regularly.
