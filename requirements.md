# Guitar Fingerstyle Tab Editor
**Product Requirements Document (PRD)**

Version: 1.0  
Status: Requirements Draft  
Scope: Initial Version (MVP)

---

## 1. Product Overview

### 1.1 Purpose

A lightweight guitar tablature editor designed for guitar learners who want to transcribe fingerstyle arrangements by listening to songs.

The application focuses on recording guitar notes across six strings, organizing them into measures, and adding chord annotations.

It is NOT intended to be a full-featured music notation application like Guitar Pro or TuxGuitar.

### 1.2 Core Philosophy

- Prioritize transcription simplicity over music theory.
- No mandatory time signatures or rhythmic constraints.
- Allow unlimited notes within each measure.
- Support direct keyboard-based tablature editing.
- Keep the interface simple and focused.

---

## 2. Functional Requirements

### 2.1 Guitar Tablature Editor

**FR-001: Unlimited Notes per Measure**
- Users can add unlimited notes within a measure.
- No restriction based on time signature.
- No restriction based on rhythmic value or note duration.

**FR-002: Flexible Note Editing**
- Insert notes between existing notes.
- Remove individual notes.
- Edit existing fret numbers.
- Existing notes should shift accordingly when inserting or removing positions.

**FR-003: Six-String Tablature**
- Display six horizontal lines representing guitar strings.
- Support fret number input.
- Support open strings (`0`).
- Support `x` notation for muted or percussive hits.
- No separate classification for melody, bass, chords, or percussion.

**FR-004: No Time Signature Requirements**
- Users do not need to define a time signature.
- Measures are organizational containers, not mathematically constrained musical measures.
- No rhythmic accuracy validation.

**FR-005: Traditional Tablature Layout**
- Use a conventional six-string guitar tab layout.
- Fret numbers appear directly on their respective strings.

**FR-006: Direct Tablature Input**
- Users can click directly on the tablature and type fret numbers.
- Support keyboard-based editing.
- Users can edit existing notes directly.

**FR-007: Shared Horizontal Positions**
- All six strings share the same horizontal positions.
- Notes in the same column represent grouped events.
- Multiple strings can contain notes in the same column.
- Empty string positions are allowed.
- Inserting or removing a position affects subsequent columns.

**FR-008: Simple Notation**
- Support numeric fret numbers.
- Support `x` notation.
- No advanced music notation is required.

**FR-009: Simultaneous Notes**
- Multiple strings can contain notes in the same horizontal column.
- This represents notes played together.

**FR-010: Sequential Notes**
- Users can enter multiple notes sequentially on the same string.
- Notes are placed in different horizontal positions.

### 2.2 Measure Management

**FR-011: Dynamic Measure Width**
- Each measure starts with a reasonable minimum width.
- The measure automatically expands as more notes are added.
- Inserting notes shifts subsequent notes to the right.
- Removing notes closes the gap.
- No maximum note count per measure.
- Users can manually create a new measure at any time.

**FR-012: Create New Measure**
Users can create a new measure through:
- Pressing `Enter`.
- Clicking the `+ Add Measure` button.

The new measure starts empty.

**FR-017: Hybrid Measure Layout**
- Each measure appears as a separate block.
- Multiple measures appear side by side when screen space allows.
- Measures wrap to the next row when necessary.
- Users can scroll vertically to review the entire song.
- Each measure maintains its own dynamic width.

**FR-018: Drag-and-Drop Measure Reordering**
- Users can drag and drop measures to change their order.
- Measure numbering updates automatically.
- The tablature content remains unchanged during reordering.

### 2.3 Keyboard Navigation and Editing

**FR-013: Configurable Cursor Navigation**

Support two navigation modes:

1. Auto-move:
   - After entering a fret number, the cursor automatically moves to the next horizontal position on the same string.

2. Manual navigation:
   - The cursor remains in its current position.
   - Users manually navigate using arrow keys.

Users can switch between these modes through application settings.

**FR-014: Keyboard Shortcuts**

| Shortcut | Action |
|---|---|
| Arrow keys | Navigate between strings and positions |
| Enter | Create a new measure |
| Backspace | Delete previous note |
| Delete | Delete selected note |
| Insert | Insert a horizontal position |
| Ctrl + Z | Undo |
| Ctrl + Shift + Z | Redo |

Custom shortcut configuration is not required.

### 2.4 Song Management

**FR-015: Song-Based Project Structure**
- Each project represents one song.
- Each song contains multiple measures.
- Users can add, edit, and delete measures.
- Measures maintain their order.
- Song transcription progress should be saved.

**FR-016: Song Metadata**

Each song supports:

| Field | Requirement |
|---|---|
| Song Title | Required |
| Artist | Optional |
| Original Song URL | Optional |
| Personal Notes | Optional |

All metadata can be edited later.

### 2.5 Chord Annotation

**FR-019: One Chord Annotation per Measure**

Each measure supports zero or one chord annotation.

Requirements:
- Display the chord name above its corresponding measure.
- Users can add a chord annotation.
- Users can edit the chord annotation.
- Users can remove the chord annotation.
- Chord names are free text.

Examples:
- `C`
- `Am`
- `Am7`
- `Dsus4`
- `C/G`

Chord annotations are independent of tablature notes.

No automatic chord detection or chord calculation is required.

---

## 3. Non-Functional Requirements and Scope Decisions

### NFR-001: No Audio Playback in Initial Version

The initial version is a transcription and note-taking application.

Out of scope:
- Audio playback.
- MIDI playback.
- Tempo control.
- Note duration.
- Metronome.
- Audio generation.

### NFR-002: Simplicity

- Avoid unnecessary music theory concepts.
- Avoid complicated music notation interfaces.
- Keep interactions intuitive.
- Prioritize fast note entry and editing.

### NFR-003: No Technology Stack Decisions Yet

Technology stack, frameworks, databases, and implementation architecture are outside the scope of this requirements stage.

---

## 4. Explicitly Out of Scope

The following features are not required for the initial version:

- Professional music notation.
- Time signature configuration.
- Rhythmic subdivision.
- Note duration management.
- Melody/Bass/Chord classification.
- Automatic chord recognition.
- Audio playback.
- MIDI support.
- Metronome.
- Advanced music theory features.
- Custom keyboard shortcut configuration.
- Multiple guitar tuning configuration.

---

## 5. Product Summary

The application is a lightweight, free-form guitar tablature editor for fingerstyle transcription.

Its core capabilities are:

1. Record notes on six guitar strings.
2. Enter fret numbers directly using the keyboard.
3. Add unlimited notes without rhythmic restrictions.
4. Align notes vertically to represent simultaneous playing.
5. Insert, delete, and edit notes freely.
6. Organize notes into dynamically expanding measures.
7. Organize multiple measures under a song.
8. Reorder measures using drag and drop.
9. Add one chord annotation per measure.
10. Save and manage song transcriptions.

**The primary goal is to help guitar learners capture what they hear, without requiring them to understand formal music notation or music theory.**