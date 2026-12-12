# Snapzy
AI Powered Smart Camera

## Expo SDK 58

Open this folder in VS Code. Select Terminal > New Terminal > Command Prompt.
Use Node 22.17.0 and npm 10.9.2 or compatible versions.

    npm ci
    npm start

Use Expo Go with SDK 58 support. Connect the phone and computer to the same Wi-Fi. Scan the terminal QR code in Expo Go on Android or Camera on iPhone.
If Windows prompts about Node network access, use a trusted private network.
Stop the server with Ctrl+C.

## Phone check

1. Switch languages and enter the demo. Complete or skip the guide. Reopen the project to verify it remembers the choice.
2. Allow camera access. Try switching between both cameras.
3. Tap Poses. Swipe and select a reference. Toggle Overlay and Mini. Tap Next to cycle or × to remove.
4. Tap the white shutter. Use Share to keep a copy before retaking. The camera file is temporary. Guides stay out of the photo.

This project uses local pose cards and an on-device model. The original HTML concept remains separate. Reference images come from the original prototype's Unsplash links.

## Eagy and studio update

Run npm ci after pulling. Use npx expo start --tunnel --clear when testing via a hotspot with an Expo account.

- Tap Eagy or AI Pose. Auto pose takes one temporary photo and uses PoseNet landmarks plus simple framing and exposure rules to suggest a tip. The speaker reads guidance if your device has a voice for the selected language. Tap Eagy Check in the editor for another check.
- Hands-free samples up to six temporary photos while armed. Hold one wrist clearly above a visible shoulder for a three-second countdown. Tap Stop to cancel. Device shutter sounds may play. The model focuses on one person, may miss gestures and can trigger unintentionally. Group tips are manual. No appearance scores.
- Choose a daily card or import a photo from the gallery for Mini or Overlay. Pinterest opens a separate search. Import only images you can use. No automatic Pinterest sync.
- Portrait crops to 4:5. Zoom displays the relative position in the camera zoom range. Vibes are applied after capture. Filter selection in the editor starts from the original, so choose the look before cropping. Filter output has a longest edge of up to 1800 pixels.
- Booth combines four shutter presses. Dump combines 2–9 gallery photos. Use Share to keep results. Session files are temporary. Settings contains Restart and Phone camera.
- AI and image processing run in a local WebView. No subscription billing or sign-in is active.

## Vision runtime

studio/vision.json is a JSON string containing a local browser bundle of TensorFlow.js 3.21.0, PoseNet 2.2.2 and the MobileNetV1 0.50 quant2 stride 16 model. See studio/NOTICES.txt and Apache-2.0.txt. To rebuild in a separate temporary directory, copy studio/vision.src.txt as vision.js. Install @tensorflow/tfjs@3.21.0, @tensorflow-models/posenet@2.2.2 and esbuild@0.28.2. Download model-stride16.json as net.json and group1-shard1of1.bin as net.bin from https://storage.googleapis.com/tfjs-models/savedmodel/posenet/mobilenet/quant2/050/ then run

    npx esbuild vision.js --bundle --minify --loader:.bin=binary --legal-comments=external --outfile=vision.min.js
    node -e "const fs=require('fs');fs.writeFileSync('vision.json',JSON.stringify(fs.readFileSync('vision.min.js','utf8')))"

Copy vision.json and the corresponding legal notices back into studio.
