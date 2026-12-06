# NIRBHAYA — Frontend Integration Guide

This guide is designed for the Frontend Engineer developing the mobile (React Native / Flutter / Android) and web client applications for **NIRBHAYA**.

---

## 1. Firebase Client SDK Setup

### 1.1 Web / React / React Native Initialization
```typescript
import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, PhoneAuthProvider, signInWithCredential } from 'firebase/auth';
import { getFirestore, onSnapshot, doc, collection, query, where, orderBy } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import { getMessaging, getToken, onMessage } from 'firebase/messaging';

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: "nirbhaya-safety-prod",
  storageBucket: "nirbhaya-safety-prod.appspot.com",
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);
```

> [!IMPORTANT]
> The frontend client only requires standard public client configuration (`apiKey`, `appId`, `projectId`). Never place Firebase Admin credentials, Service Account JSONs, Gemini API keys, or SMS Gateway credentials inside the frontend application.

---

## 2. Authentication Flow

```mermaid
sequenceDiagram
  autonumber
  actor User
  participant MobileApp as Mobile App (Frontend)
  participant FirebaseAuth as Firebase Auth SDK
  participant Backend as NIRBHAYA Backend API
  participant Firestore as Cloud Firestore

  User->>MobileApp: Sign In (Google / Phone OTP / Email)
  MobileApp->>FirebaseAuth: Authenticate user
  FirebaseAuth-->>MobileApp: Returns UserCredential & ID Token
  MobileApp->>Backend: POST /api/v1/users/profile (Bearer ID_Token)
  Backend->>Firestore: Creates user profile & initializes privacy settings
  Backend-->>MobileApp: Returns UserProfile { userId, fullName, roles, ... }
  MobileApp->>MobileApp: Cache ID Token & Schedule Automatic Refresh
```

### 2.1 Fetching and Attaching the ID Token
All backend requests must include the Firebase ID Token in the `Authorization` header:

```typescript
import axios from 'axios';
import { auth } from './firebaseConfig';

const apiClient = axios.create({
  baseURL: 'https://asia-south1-nirbhaya-safety-prod.cloudfunctions.net/api/api/v1',
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use(async (config) => {
  const currentUser = auth.currentUser;
  if (currentUser) {
    // Force refresh if token is nearing expiration (< 5 mins left)
    const idToken = await currentUser.getIdToken(false);
    config.headers.Authorization = `Bearer ${idToken}`;
  }
  return config;
});

export default apiClient;
```

---

## 3. Standard API Response Structure

### 3.1 Success Envelope
```json
{
  "success": true,
  "message": "Safety session started successfully",
  "data": {
    "id": "sess_91238491",
    "status": "active",
    "sharingToken": "e7b0a7c4-82a1-42cb-b1b7-a3cfd73d6b8b",
    "scheduledCheckinDeadline": "2026-11-30T18:45:00.000Z"
  },
  "timestamp": "2026-11-30T17:45:00.000Z"
}
```

### 3.2 Error Envelope
```json
{
  "success": false,
  "error": {
    "code": "ACTIVE_SESSION_EXISTS",
    "message": "A safety session is already active",
    "details": null
  },
  "timestamp": "2026-11-30T17:45:00.000Z"
}
```

---

## 4. Realtime Firestore Listeners (Live Client Subscriptions)

Direct realtime subscriptions should be used on the client for live chat and active emergency status:

### 4.1 Listening to Conversation Messages in Realtime
```typescript
import { db } from './firebaseConfig';
import { collection, query, where, orderBy, onSnapshot } from 'firebase/firestore';

export const subscribeToMessages = (conversationId: string, onNewMessages: (msgs: any[]) => void) => {
  const q = query(
    collection(db, 'messages'),
    where('conversationId', '==', conversationId),
    orderBy('createdAt', 'asc')
  );

  return onSnapshot(q, (snapshot) => {
    const messages = snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));
    onNewMessages(messages);
  });
};
```

### 4.2 Listening to Active Emergency SOS Acknowledgements
```typescript
export const subscribeToAlert = (alertId: string, onAlertUpdate: (alert: any) => void) => {
  return onSnapshot(doc(db, 'emergencyAlerts', alertId), (docSnap) => {
    if (docSnap.exists()) {
      onAlertUpdate({ id: docSnap.id, ...docSnap.data() });
    }
  });
};
```

---

## 5. Background GPS Heartbeat Loop (Client Best Practices)

To ensure device continuity during active safety sessions:
1. When starting journey: call `POST /api/v1/safety/sessions`.
2. Schedule a periodic background task (e.g., using `expo-task-manager` or Android Foreground Service) every **60 to 120 seconds**.
3. Call `POST /api/v1/safety/sessions/:id/heartbeat` with the current GPS coordinates and battery percentage.
4. If connectivity is lost, cache the offline coordinates locally and sync once connection returns. The server will use the last authorized timestamp and display an accuracy indicator.
5. When journey concludes: call `POST /api/v1/safety/sessions/:id/end` to immediately revoke the sharing link.

---

## 6. FCM Push Notification Registration

```typescript
import { getMessaging, getToken, onMessage } from 'firebase/messaging';

export const registerForPushNotifications = async () => {
  const messaging = getMessaging();
  const permission = await Notification.requestPermission();
  
  if (permission === 'granted') {
    const fcmToken = await getToken(messaging, {
      vapidKey: process.env.EXPO_PUBLIC_FIREBASE_VAPID_KEY,
    });

    // Save token to user profile
    await apiClient.patch('/users/me', {
      notificationPreferences: {
        fcmTokens: [fcmToken],
        pushEnabled: true,
      },
    });
  }
};
```

---

## 7. Error Codes Reference

| Error Code | HTTP Status | Description | User Action Required |
|---|---|---|---|
| `UNAUTHORIZED` | 401 | Missing or invalid ID token | Prompt user to log in again |
| `TOKEN_EXPIRED` | 401 | Firebase Auth token has expired | Call `user.getIdToken(true)` to refresh |
| `FORBIDDEN` | 403 | Insufficient role or access permissions | Show permission error |
| `ACTIVE_SESSION_EXISTS` | 409 | User already has an active safety session | Prompt to resume or end active session |
| `CANNOT_BLOCK_SELF` | 400 | User tried to block themselves | Invalid input |
| `RATE_LIMIT_EXCEEDED` | 429 | Rate limit exceeded | Back off for 60 seconds |
| `EVIDENCE_FORBIDDEN` | 403 | Attempted to access another user's private evidence | Access denied |
| `APP_CHECK_INVALID` | 403 | App Check token failed validation | Verify device integrity |


## Web safety and nearby workspace

The React safety dock opens a dialer or a draft addressed to a selected verified trusted contact. Red SOS offers the Maharashtra Women Helpline (181) and national emergency response (112). The listed 181 action is a voice call. In the civic sandbox, the safety dock links to synthetic journey controls. The Firebase-backed Emergency page retains a separate explicit action for the app’s own alert service.

The nearby workspace requires a user action before watching position. It updates the app’s evidence search with coordinates rounded to three decimal places and clears tracking when stopped or when the signed-in account changes. The browser renders OpenStreetMap tiles for the approximate view. Directions open Google Maps for the chosen place. The sandbox ranks sample Pune stops and assistance points on the device. Directory entries are limited to the available data.

Google account continuation uses the configured Firebase provider. The Aadhaar notice is optional and approval-gated under the existing provider policy. The web form accepts no Aadhaar identifiers.
