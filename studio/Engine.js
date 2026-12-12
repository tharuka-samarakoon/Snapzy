import React, {
  useRef,
  useImperativeHandle,
  forwardRef,
  useEffect,
} from "react";
import { WebView } from "react-native-webview";
import { File, Paths } from "expo-file-system";
import { manipulateAsync, SaveFormat } from "expo-image-manipulator";
import { html } from "./processor";
const source = { html };
export default React.memo(
  forwardRef(function Engine(_, ref) {
    const web = useRef(),
      queue = useRef(new Map()),
      loaded = useRef(false),
      model = useRef(false),
      seq = useRef(0);
    useEffect(
      () => () => {
        for (const task of queue.current.values()) {
          clearTimeout(task.timer);
          task.reject(Error("Closed"));
        }
        queue.current.clear();
      },
      [],
    );
    useImperativeHandle(
      ref,
      () => async (type, paths, filter) => {
        if (!loaded.current) throw Error("Studio loading. Try again.");
        const images = [];
        for (const path of paths) {
          if (type === "scan" || type === "collage") {
            const tmp = await manipulateAsync(
              path,
              [{ resize: { width: type === "scan" ? 360 : 1000 } }],
              { compress: 0.84, base64: true, format: SaveFormat.JPEG },
            );
            images.push(tmp.base64);
            if (tmp.uri !== path) new File(tmp.uri).delete();
          } else images.push(await new File(path).base64());
        }
        const id = ++seq.current;
        const output = await new Promise((resolve, reject) => {
          const timer = setTimeout(() => {
            queue.current.delete(id);
            model.current = false;
            reject(Error("Please try again"));
          }, 25000);
          queue.current.set(id, { resolve, reject, timer });
          if (type === "scan" && !model.current) {
            // Pass the local bundle in smaller pieces to avoid oversized native messages.
            const code = require("./vision.json");
            web.current.injectJavaScript("window.snapCode='';true;");
            for (let offset = 0; offset < code.length; offset += 96000) {
              web.current.injectJavaScript(
                "window.snapCode+=" +
                  JSON.stringify(code.slice(offset, offset + 96000)) +
                  ";true;",
              );
            }
            web.current.injectJavaScript(
              "if(!window.detect){const script=document.createElement('script');script.textContent=window.snapCode;document.head.appendChild(script)}window.snapCode='';true;",
            );
            model.current = true;
          }
          web.current.injectJavaScript(
            "window.processJob(" +
              JSON.stringify({ type, images, filter, id }) +
              ");true;",
          );
        });
        if (!output.jpeg) return output;
        const dest = new File(Paths.cache, "snapzy-" + Date.now() + ".jpg");
        dest.create();
        dest.write(output.jpeg, { encoding: "base64" });
        return dest.uri;
      },
      [],
    );
    return (
      <WebView
        ref={web}
        style={{ width: 2, height: 2 }}
        onContentProcessDidTerminate={() => web.current?.reload()}
        onRenderProcessGone={() => web.current?.reload()}
        containerStyle={{
          position: "absolute",
          width: 2,
          height: 2,
          opacity: 0,
        }}
        source={source}
        originWhitelist={["*"]}
        onLoadStart={() => {
          model.current = false;
          loaded.current = false;
        }}
        onLoadEnd={() => {
          loaded.current = true;
        }}
        onMessage={({ nativeEvent }) => {
          const result = JSON.parse(nativeEvent.data),
            job = queue.current.get(result.id);
          if (job) {
            clearTimeout(job.timer);
            queue.current.delete(result.id);
            if (result.error) {
              model.current = false;
              job.reject(Error(result.error));
            } else job.resolve(result);
          }
        }}
      />
    );
  }),
);
