# Discard Mirror (experimental iOS companion)

A native iOS 27+ SwiftUI sender for Discard's Phone Mirroring receiver. It uses the system ScreenCaptureKit full-display picker, requests screen-capture background mode, and transmits video using WebRTC with PeerJS signaling. No recording or microphone in this version.

## Build and installation
The [GitHub Actions workflow](https://github.com/helpmeid/Discard/actions/workflows/ios-mirror.yml) builds an **unsigned** device IPA. A successful build artifact is not a signed/installable app. Signing requires an Apple provisioning profile that authorizes the screen-recording entitlement if required by the device. Verify that your distribution/signing method preserves the entitlement and actually supports this background mode. SideStore's official setup normally requires a computer once. This project does not supply signing credentials, a TestFlight release, or an iPhone-only installer. Do not install unknown configuration profiles or share Apple credentials.

## Pair
1. Open Games > Phone Mirroring > Watch on Chromebook in Discard 5.8.4 or newer.
2. Open the installed native companion. Enter the five-letter code. Compare the PIN on both devices, then approve on the Chromebook.
3. Tap Start full-screen sharing on the iPhone. Select the whole display in the system picker. Wait for live video before changing apps.
4. Stop in the app or system capture controls. The app never writes capture frames to disk.

## Status
Experimental source; compile and physical-device test required. Screen rotation, background delivery, network traversal, entitlement availability, and PeerJS interoperability need device testing. The public signaling and relay services may be unavailable on restricted networks. Browser sharing still works independently.
