\\Mridul khandelwal
\\this is my p2p file


# StudyMesh — Peer-to-Peer Study Room

StudyMesh is a browser-based peer-to-peer collaboration project. Students can join a shared room code and exchange chat messages, shared notes, and a small task list directly between browsers using WebRTC through the Trystero library.

## Features
- Join a room using a shared room code.
- Real-time peer-to-peer room chat.
- Share a collaborative text notebook with connected peers.
- Add, complete, and delete study tasks and sync the task list.
- Display names and a connected-peer list.
- Invite link generated from the current room URL.
- Responsive layout for desktop and mobile.

## Technologies
- HTML5, CSS3, JavaScript ES Modules
- Trystero (WebRTC peer-to-peer connection)
- Browser APIs: URL, Clipboard, localStorage

## Run the project
Because the app uses JavaScript modules, run it from a local web server rather than opening `index.html` directly.

### Option 1: Python
```bash
cd studymesh-p2p
python3 -m http.server 8000
```
Then open http://localhost:8000 in your browser.

### Option 2: VS Code
Install the Live Server extension, open the project folder, right-click `index.html`, and choose **Open with Live Server**.

## How to test P2P
1. Open the app in two different browser windows or devices.
2. Enter exactly the same room code in both, for example `upes-study-2026`.
3. Click **Join room** in both browsers.
4. Send a chat message, share notes, or add a task. The other connected browser should receive the update.
5. Try a different room code to create a separate room.

## Important notes
- Both peers need internet access and a compatible browser. WebRTC connectivity can depend on network and NAT/firewall conditions.
- The room code acts as a basic room password, not strong authentication. Do not use sensitive or confidential information.
- This is a front-end demonstration. It does not include a central database or guaranteed message history across devices. Chat is held in memory; notes and tasks are held in the current page state and exchanged with peers.
- The app imports Trystero from `https://esm.run`, so the first load requires internet access.
