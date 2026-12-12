import React, { useRef } from "react";
import { Alert, Platform, View } from "react-native";
import { WebView } from "react-native-webview";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import * as Library from "expo-media-library/legacy";
import { editorPage } from "./editorPage";
const source = { html: editorPage };
export default function Editor({
  uri,
  preset,
  si,
  onClose,
  onBusy,
  onCheck,
  onKeep,
}) {
  const web = useRef(null),
    lock = useRef(false);
  const failed = (e) => Alert.alert("Snapzy", e.message);
  async function load() {
    try {
      const data = await new File(uri).base64();
      web.current?.injectJavaScript("window.photoParts=[];true;");
      for (let i = 0; i < data.length; i += 120000) {
        web.current?.injectJavaScript(
          "window.photoParts.push('" + data.slice(i, i + 120000) + "');true;",
        );
      }
      web.current?.injectJavaScript(
        "window.start(window.photoParts.join('')" +
          "," +
          Boolean(si) +
          "," +
          JSON.stringify(preset) +
          ");window.photoParts=null;true;",
      );
    } catch (e) {
      failed(e);
    }
  }
  function actionIsAI(data) {
    try {
      return ["auto", "check"].includes(JSON.parse(data).action);
    } catch {
      return false;
    }
  }
  async function handle({ nativeEvent }) {
    if (lock.current) return;
    lock.current = true;
    onBusy(true);
    try {
      const { action, jpeg } = JSON.parse(nativeEvent.data);
      if (action === "back") {
        onClose();
        return;
      }
      if (!["check", "auto", "share", "save"].includes(action))
        throw Error("Could not open this image.");
      let path = uri;
      if (jpeg) {
        const dest = new File(
          Paths.cache,
          "snapzy-edit-" + Date.now() + ".jpg",
        );
        dest.create();
        dest.write(jpeg, { encoding: "base64" });
        path = dest.uri;
      }
      if (action === "check" || action === "auto") {
        try {
          const result = await onCheck(path, action === "auto");
          if (action === "auto" && result)
            web.current?.injectJavaScript(
              "window.applyTone(" + JSON.stringify(result) + ");true;",
            );
        } finally {
          if (jpeg) new File(path).delete();
        }
        return;
      }
      if (action === "share") {
        await Sharing.shareAsync(path);
        onKeep(path);
        return;
      }
      if (
        Platform.OS === "ios" ||
        (Platform.OS === "android" && Platform.Version < 29)
      ) {
        const p = await Library.requestPermissionsAsync(true, ["photo"]);
        if (!p.granted) throw Error("Allow photo saving or use Share.");
      }
      await Library.saveToLibraryAsync(path);
      onKeep(path);
      Alert.alert("Snapzy", si ? "ෆොටෝ එක සුරැකුවා" : "Saved to Photos");
    } catch (e) {
      if (actionIsAI(nativeEvent.data)) {
        Alert.alert("Eagy", e.message);
        return;
      }
      Alert.alert("Snapzy", e.message, [
        { text: "OK" },
        {
          text: "Share original",
          onPress: () => Sharing.shareAsync(uri).catch(failed),
        },
      ]);
    } finally {
      onBusy(false);
      lock.current = false;
      web.current?.injectJavaScript("window.done();true;");
    }
  }
  return (
    <View style={{ flex: 1, backgroundColor: "black" }}>
      <WebView
        ref={web}
        originWhitelist={["*"]}
        style={{ backgroundColor: "#060607" }}
        source={source}
        scrollEnabled={false}
        onMessage={handle}
        onLoadEnd={load}
        onError={() => {
          Alert.alert("Snapzy", "Editor unavailable");
          onClose();
        }}
      />
    </View>
  );
}
