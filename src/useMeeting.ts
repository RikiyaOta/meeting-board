import { useCallback, useEffect, useRef, useState } from "react";
import { emptyMeeting, normalize, type Meeting } from "./meeting";
import { clearMeeting, loadMeeting, saveMeeting, STORAGE_KEY } from "./storage";

export type Update = (change: (meeting: Meeting) => Meeting) => void;

/** 会議のデータ。変えるたびにブラウザ内へ保存する */
export function useMeeting() {
  const [meeting, setMeeting] = useState(loadMeeting);
  const [saved, setSaved] = useState(true);
  const latest = useRef(meeting);

  const update = useCallback<Update>((change) => {
    latest.current = normalize(change(latest.current));
    setSaved(saveMeeting(latest.current));
    setMeeting(latest.current);
  }, []);

  const clear = useCallback(() => {
    clearMeeting();
    latest.current = emptyMeeting();
    setSaved(true);
    setMeeting(latest.current);
  }, []);

  // 別のタブで変えた内容を取り込む。取り込まないと、古い内容で上書きしてしまう
  useEffect(() => {
    const reload = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY && event.key !== null) return;
      latest.current = loadMeeting();
      setMeeting(latest.current);
    };
    window.addEventListener("storage", reload);
    return () => window.removeEventListener("storage", reload);
  }, []);

  return { meeting, saved, update, clear };
}
