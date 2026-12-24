/* Video to GIF — canvas frame extraction + gif.js, fully local.
   Also supports Photos → GIF: any set of photos becomes the frames. */
"use strict";

(function () {

  var els = {
    dropzone: document.getElementById("dropzone"),
    editor: document.getElementById("editor-panel"),
    video: document.getElementById("video"),
    start: document.getElementById("start"),
    end: document.getElementById("end"),
    width: document.getElementById("width"),
    fps: document.getElementById("fps"),
    make: document.getElementById("make-btn"),
    cancel: document.getElementById("cancel-btn"),
    msg: document.getElementById("msg"),
    result: document.getElementById("result-panel"),
    img: document.getElementById("gif-img"),
    download: document.getElementById("download-btn"),

    prog: document.getElementById("prog"),
    progBar: document.getElementById("prog-bar"),

    modeVideo: document.getElementById("mode-video"),
    modePhotos: document.getElementById("mode-photos"),
    videoSection: document.getElementById("video-section"),
    photosSection: document.getElementById("photos-section"),
    photoDrop: document.getElementById("photo-dropzone"),
    photoPanel: document.getElementById("photo-panel"),
    photoList: document.getElementById("photo-list"),
    photoWidth: document.getElementById("photo-width"),
    photoFit: document.getElementById("photo-fit"),
    photoBg: document.getElementById("photo-bg"),
    photoMake: document.getElementById("photo-make"),
    photoCancel: document.getElementById("photo-cancel"),
    photoMsg: document.getElementById("photo-msg"),
    photoProg: document.getElementById("photo-prog"),
    photoProgBar: document.getElementById("photo-prog-bar")
  };

  var lastBlob = null;
  var busy = false;
  var rawFile = null;
  var job = null;
  var videoUrl = null;
  var MAX_FRAME_BYTES = 96 * 1024 * 1024;
  var STALL_MS = 45000;

  function clearResult() {
    if (lastBlob) URL.revokeObjectURL(els.img.src);
    lastBlob = null;
    els.img.removeAttribute("src");
    els.result.classList.add("hidden");
  }

  function beginLocal(photo) {
    clearResult();
    var task = {photo: photo, gif: null, timer: null, cleanupSeek: null};
    job = task;
    busy = true;
    els.make.disabled = els.photoMake.disabled = true;
    (photo ? els.photoCancel : els.cancel).classList.remove("hidden");
    return task;
  }

  function dispose(task) {
    clearTimeout(task.timer);
    if (task.cleanupSeek) task.cleanupSeek();
    if (task.gif) {
      // gif.js exposes its worker arrays. Terminate idle workers too, otherwise each conversion leaks them.
      [task.gif.activeWorkers, task.gif.freeWorkers].forEach(function (workers) {
        if (workers) workers.splice(0).forEach(function (worker) {
          worker.onmessage = null;
          worker.onerror = null;
          worker.terminate();
        });
      });
      task.gif.running = false;
    }
  }

  function finishLocal(task, message, kind, blob) {
    if (job !== task) return;
    job = null;
    dispose(task);
    busy = false;
    els.make.disabled = els.photoMake.disabled = false;
    els.cancel.classList.add("hidden");
    els.photoCancel.classList.add("hidden");
    els.make.textContent = "Create GIF";
    els.photoMake.textContent = "Create GIF from photos";
    endBar(els.prog);
    endBar(els.photoProg);
    (task.photo ? showPhotoMsg : showMsg)(message, kind);
    if (blob) {
      lastBlob = blob;
      els.img.src = URL.createObjectURL(blob);
      els.result.classList.remove("hidden");
      els.result.scrollIntoView({behavior: "smooth", block: "start"});
    }
  }

  function cancelLocal() {
    if (job) finishLocal(job, "Encoding cancelled. You can try again.", "info");
  }

  els.cancel.addEventListener("click", cancelLocal);
  els.photoCancel.addEventListener("click", cancelLocal);

  function guardProgress(task) {
    clearTimeout(task.timer);
    task.timer = setTimeout(function () {
      finishLocal(task, "GIF processing stopped responding. Try again or choose a smaller width/frame rate.", "err");
    }, STALL_MS);
  }

  function makeEncoder(task, w, h) {
    var gif = new GIF({
      workers: navigator.deviceMemory && navigator.deviceMemory <= 2 ? 1 : Math.max(1, Math.min(2, navigator.hardwareConcurrency || 1)),
      quality: 15,
      width: w, height: h,
      workerScript: new URL("../assets/vendor/gif.worker.js", document.baseURI).href
    });
    task.gif = gif;
    return gif;
  }

  function renderEncoder(task, doneText) {
    var gif = task.gif;
    var button = task.photo ? els.photoMake : els.make;
    function progress(p) {
      if (job !== task) return;
      guardProgress(task);
      var pc = Math.round(p * 100);
      var text = "Encoding GIF… " + pc + "%";
      (task.photo ? showPhotoMsg : showMsg)(text, "busy");
      button.textContent = text;
      setBar(task.photo ? els.photoProg : els.prog, task.photo ? els.photoProgBar : els.progBar, pc);
    }
    gif.on("progress", progress);
    gif.on("finished", function (blob) {
      finishLocal(task, doneText(blob), "ok", blob);
    });
    try {
      progress(0);
      gif.render();
      // gif.js does not surface worker errors on its own.
      gif.activeWorkers.concat(gif.freeWorkers).forEach(function (worker) {
        worker.onerror = function () {
          finishLocal(task, "GIF encoding worker failed. Try again or use smaller settings.", "err");
        };
        worker.onmessageerror = worker.onerror;
      });
    } catch (err) {
      finishLocal(task, "Could not start GIF encoding. Try again or use smaller settings.", "err");
    }
  }

  /* ---------- progress helpers ---------- */

  function setBar(wrap, bar, pct) {
    if (!wrap || !bar) return;
    wrap.classList.remove("hidden");
    bar.style.width = Math.max(0, Math.min(100, pct)) + "%";
  }
  function endBar(wrap) {
    if (wrap) wrap.classList.add("hidden");
  }

  /* ---------- mode switching ---------- */

  function setMode(m) {
    var video = m === "video";
    if (busy && !job) return; // Cloud request in flight; no second upload.
    cancelLocal();
    clearResult();
    els.msg.className = "msg"; els.msg.textContent = "";
    els.photoMsg.className = "msg"; els.photoMsg.textContent = "";
    els.videoSection.classList.toggle("hidden", !video);
    els.photosSection.classList.toggle("hidden", video);
    els.modeVideo.className = "btn " + (video ? "btn-primary" : "btn-secondary");
    els.modePhotos.className = "btn " + (!video ? "btn-primary" : "btn-secondary");
  }
  els.modeVideo.addEventListener("click", function () { setMode("video"); });
  els.modePhotos.addEventListener("click", function () { setMode("photos"); });

  makeDropzone({ el: els.dropzone, accept: "video", onFiles: function (files) { load(files[0]); } });

  /* ---- Local / Cloud toggle ---- */
  var procEl = document.getElementById("proc");
  /* Set when the cloud attempt failed and we are re-running on the device,
     so the result can say where the GIF was actually made. */
  var fellBackFromCloud = false;
  var fallbackReentry = false;
  var procNote = document.getElementById("proc-note");
  function isCloud() { return procEl && procEl.value === "cloud"; }
  function updateProcNote() {
    if (!procNote) return;
    procNote.textContent = isCloud()
      ? "Cloud mode: the file is uploaded to our own processing server, processed, and deleted immediately — nothing is stored. If the server is busy, the tool falls back to local processing automatically."
      : "How it works (local): everything runs on your device — nothing ever leaves it. Works offline too.";
  }
  if (procEl) procEl.addEventListener("change", function () { cancelLocal(); clearResult(); updateProcNote(); });
  updateProcNote();

  function showMsg(text, kind) {
    els.msg.textContent = text;
    els.msg.className = "msg " + (kind || "info");
  }
  function showPhotoMsg(text, kind) {
    els.photoMsg.textContent = text;
    els.photoMsg.className = "msg " + (kind || "info");
  }

  /* ================= PHOTOS → GIF ================= */

  var photos = []; /* {img, name, size, dur, url} */

  makeDropzone({
    el: els.photoDrop, accept: "image", multiple: true,
    onFiles: function (files) { addPhotos(files); }
  });

  function addPhotos(files) {
    var imgs = [];
    files.forEach(function (f) {
      if (f && /^image\//.test(f.type)) imgs.push(f);
    });
    if (!imgs.length) { toast("No image files found.", "err"); return; }
    cancelLocal(); clearResult();

    /* reserve slots so photos land in the order they were picked,
       no matter which one finishes loading first */
    var base = photos.length;
    var loaded = 0;
    for (var k = 0; k < imgs.length; k++) photos.push(null);

    function allDone() {
      photos = photos.filter(Boolean); /* drop any that failed to load */
      renderPhotos();
      els.photoPanel.classList.remove("hidden");
      els.photoPanel.scrollIntoView({ behavior: "smooth", block: "start" });
      showPhotoMsg("Added " + photos.length + " photo" + (photos.length > 1 ? "s" : "") + ". Reorder with the arrows, set each duration, then Create GIF.", "ok");
    }

    imgs.forEach(function (f, idx) {
      var url = URL.createObjectURL(f);
      var img = new Image();
      img.onload = function () {
        photos[base + idx] = { img: img, name: f.name, size: f.size, dur: 0.8, url: url };
        if (++loaded === imgs.length) allDone();
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        if (++loaded === imgs.length) allDone();
      };
      img.src = url;
    });
  }

  function renderPhotos() {
    els.photoList.innerHTML = "";
    photos.forEach(function (p, i) {
      var durWrap = document.createElement("div");
      durWrap.style.display = "flex";
      durWrap.style.alignItems = "center";
      durWrap.style.gap = "6px";
      durWrap.style.flexShrink = "0";
      var dur = document.createElement("input");
      dur.type = "number";
      dur.min = "0.1";
      dur.step = "0.1";
      dur.value = p.dur.toFixed(1);
      dur.style.width = "64px";
      dur.title = "Seconds this photo stays on screen";
      dur.addEventListener("change", function () {
        p.dur = Math.max(0.1, parseFloat(dur.value) || 0.8);
        dur.value = p.dur.toFixed(1);
      });
      var durLabel = document.createElement("span");
      durLabel.className = "size";
      durLabel.textContent = "sec";
      durWrap.appendChild(dur);
      durWrap.appendChild(durLabel);

      var row = renderFileRow(p.file || new File([], p.name), {
        url: p.url,
        nameHtml: escapeHtml((i + 1) + ". " + p.name),
        sizeHtml: formatBytes(p.size) + " · " + p.img.naturalWidth + "×" + p.img.naturalHeight,
        controls: [
          durWrap,
          ["↑", "Move earlier", function () {
            if (i > 0) { photos.splice(i - 1, 0, photos.splice(i, 1)[0]); renderPhotos(); }
          }],
          ["↓", "Move later", function () {
            if (i < photos.length - 1) { photos.splice(i + 1, 0, photos.splice(i, 1)[0]); renderPhotos(); }
          }],
          ["✕", "Remove", function () {
            URL.revokeObjectURL(p.url);
            photos.splice(i, 1);
            renderPhotos();
            if (!photos.length) els.photoPanel.classList.add("hidden");
          }]
        ]
      });

      els.photoList.appendChild(row);
    });
  }

  els.photoMake.addEventListener("click", function () {
    if (busy) return;
    if (!photos.length) { toast("Add some photos first.", "err"); return; }

    var w = parseInt(els.photoWidth.value, 10);
    var fit = els.photoFit.value;
    var bg = els.photoBg.value;

    /* the GIF takes the shape of the FIRST photo */
    var p0 = photos[0].img;
    var gw = w;
    var gh = Math.max(2, Math.round(p0.naturalHeight * (w / p0.naturalWidth)));

    if (photos.length * gw * gh * 4 > MAX_FRAME_BYTES) {
      showPhotoMsg("Too many large frames. Choose a smaller width or fewer photos.", "err");
      return;
    }
    var task = beginLocal(true);
    els.photoMake.textContent = "Encoding… 0%";
    showPhotoMsg("Encoding GIF… 0%", "busy");
    setBar(els.photoProg, els.photoProgBar, 0);
    try {
      var canvas = document.createElement("canvas");
      canvas.width = gw; canvas.height = gh;
      var g = canvas.getContext("2d", {willReadFrequently: true});
      var gif = makeEncoder(task, gw, gh);
      photos.forEach(function (p) {
        g.fillStyle = bg;
        g.fillRect(0, 0, gw, gh);
        var iw = p.img.naturalWidth, ih = p.img.naturalHeight;
        var scale = fit === "fill" ? Math.max(gw / iw, gh / ih) : Math.min(gw / iw, gh / ih);
        var dw = iw * scale, dh = ih * scale;
        g.drawImage(p.img, (gw - dw) / 2, (gh - dh) / 2, dw, dh);
        gif.addFrame(g, {copy: true, delay: Math.round(p.dur * 1000)});
      });
      var photoCount = photos.length;
      renderEncoder(task, function (blob) {
        return "Done! GIF ready (" + formatBytes(blob.size) + ", " + photoCount + " photos, " + gw + "×" + gh + ").";
      });
    } catch (err) {
      finishLocal(task, "Could not prepare photo frames. Try a smaller width.", "err");
    }

  });

  /* ================= VIDEO → GIF ================= */

  function load(file) {
    if (!file) return;
    if (busy && !job) return;
    cancelLocal(); clearResult();
    rawFile = file;
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    videoUrl = URL.createObjectURL(file);
    els.video.src = videoUrl;
    els.video.onloadedmetadata = function () {
      var dur = Math.min(15, els.video.duration || 15);
      els.start.value = "0";
      els.end.value = dur.toFixed(1);
      els.editor.classList.remove("hidden");
      els.editor.scrollIntoView({ behavior: "smooth", block: "start" });
      showMsg("Video loaded (" + (els.video.duration || 0).toFixed(1) + "s). GIF clips are capped at 15 seconds.", "ok");
    };
    els.video.onerror = function () {
      showMsg("Could not play this video format in the browser. Try MP4 or WEBM.", "err");
    };
  }

  function seek(t, task) {
    return new Promise(function (resolve, reject) {
      var video = els.video;
      function cleanup() {
        video.removeEventListener("seeked", onSeek);
        video.removeEventListener("error", onError);
        video.removeEventListener("loadeddata", onSeek);
        task.cleanupSeek = null;
      }
      function onSeek() {
        if (video.readyState < 2 || video.seeking) return;
        cleanup(); resolve();
      }
      function onError() { cleanup(); reject(new Error("Could not read video frame")); }
      task.cleanupSeek = function () { cleanup(); reject(new Error("Cancelled")); };
      video.addEventListener("seeked", onSeek);
      video.addEventListener("loadeddata", onSeek);
      video.addEventListener("error", onError);
      // Seeking to the current frame (often t=0) need not emit seeked.
      if (Math.abs(video.currentTime - t) < 0.00001 && video.readyState >= 2 && !video.seeking) {
        onSeek(); return;
      }
      video.currentTime = t;
    });
  }

  els.make.addEventListener("click", function () {
    if (busy) return;
    if (fallbackReentry) fallbackReentry = false;
    else fellBackFromCloud = false;
    var start = Math.max(0, Number(els.start.value));
    var end = Math.min(els.video.duration || 0, Number(els.end.value));
    if (!rawFile || !Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
      showMsg("End time must be after start time on a valid video.", "err"); return;
    }
    if (isCloud()) { cloudGif(); return; }
    end = Math.min(end, start + 15);
    var fps = Number(els.fps.value), gw = Number(els.width.value);
    var vw = els.video.videoWidth, vh = els.video.videoHeight;
    if (!vw || !vh || !fps || !gw) { showMsg("Wait until the video has loaded.", "err"); return; }
    var gh = Math.max(2, Math.round(vh * (gw / vw)));
    var frames = Math.max(1, Math.ceil((end - start) * fps));
    if (frames * gw * gh * 4 > MAX_FRAME_BYTES) {
      showMsg("This combination needs too much frame memory. Use a smaller width, frame rate or clip.", "err");
      return;
    }
    els.video.pause();
    var task = beginLocal(false);
    els.make.textContent = "Extracting… 0%";
    showMsg("Extracting frames… 0%", "busy");
    setBar(els.prog, els.progBar, 0);
    guardProgress(task);
    var canvas = document.createElement("canvas");
    canvas.width = gw; canvas.height = gh;
    var g = canvas.getContext("2d", {willReadFrequently: true});
    var gif;
    try { gif = makeEncoder(task, gw, gh); }
    catch (e) { finishLocal(task, "Could not prepare GIF encoder.", "err"); return; }
    var i = 0;

    function addNext() {
      if (job !== task) return;
      if (i >= frames) {
        renderEncoder(task, function (blob) {
          return "Done! GIF ready (" + formatBytes(blob.size) + ", " + frames + " frames, " + gw + "×" + gh + ")." +
            (fellBackFromCloud ? " Cloud processing failed; this GIF was made on your device." : "");
        });
        return;
      }
      seek(start + i / fps, task).then(function () {
        if (job !== task) return;
        // The output canvas has the decoded display aspect ratio. Always draw the complete frame.
        g.drawImage(els.video, 0, 0, gw, gh);
        var delay = Math.min(1 / fps, end - (start + i / fps));
        gif.addFrame(g, {copy: true, delay: Math.max(10, Math.round(delay * 1000))});
        i++;
        var pc = Math.round((i / frames) * 100);
        showMsg("Extracting frames… " + pc + "%", "busy");
        els.make.textContent = "Extracting… " + pc + "%";
        setBar(els.prog, els.progBar, pc);
        guardProgress(task);
        addNext();
      }).catch(function () {
        finishLocal(task, "Could not read a frame — try a slightly different range.", "err");
      });
    }
    addNext();
  });

  function cloudGif() {
    var start = Math.max(0, Number(els.start.value));
    var end = Math.min(els.video.duration || 15, Number(els.end.value));
    if (end <= start) { showMsg("End time must be after start time.", "err"); return; }
    if (end - start > 30) { end = start + 30; }
    var width = parseInt(els.width.value, 10);
    var fps = parseInt(els.fps.value, 10);
    clearResult();
    busy = true;
    els.make.disabled = true;
    els.photoMake.disabled = true;
    procEl.disabled = els.modeVideo.disabled = els.modePhotos.disabled = true;
    els.make.textContent = "Uploading… 0%";
    showMsg("Uploading your video to the cloud server… 0%", "busy");
    setBar(els.prog, els.progBar, 0);
    var stop = null;
    CloudTools.post("/video/gif", {
      file: rawFile, start: start.toFixed(3), end: end.toFixed(3),
      width: width, fps: fps
    },
    function (p) {
      /* uploading the file — proof it really goes to the server */
      if (stop) { stop(); stop = null; }
      showMsg("Uploading your video to the cloud server… " + p + "%", "busy");
      els.make.textContent = "Uploading… " + p + "%";
      setBar(els.prog, els.progBar, p);
    },
    function (attempt) {
      /* free server was asleep — waking it up */
      showMsg("Cloud server did not respond — retrying once…", "info");
    },
    function () {
      /* upload finished — server is now processing */
      if (stop) stop();
      stop = CloudTools.trackProcessing(showMsg, "your video");
      els.make.textContent = "Processing…";
      setBar(els.prog, els.progBar, 100);
    }).then(function (res) {
      if (stop) stop();
      lastBlob = new Blob([res.bytes], { type: "image/gif" });
      if (els.img.src) URL.revokeObjectURL(els.img.src);
      els.img.src = URL.createObjectURL(lastBlob);
      els.result.classList.remove("hidden");
      els.result.scrollIntoView({ behavior: "smooth", block: "start" });
      showMsg("Done! GIF ready from the server (" + formatBytes(lastBlob.size) + ", " + Math.round(end - start) + "s).", "ok");
      busy = false;
      els.make.disabled = els.photoMake.disabled = false;
      procEl.disabled = els.modeVideo.disabled = els.modePhotos.disabled = false;
      els.make.textContent = "Create GIF";
      endBar(els.prog);
    }).catch(function () {
      if (stop) stop();
      busy = false;
      els.make.disabled = els.photoMake.disabled = false;
      procEl.disabled = els.modeVideo.disabled = els.modePhotos.disabled = false;
      els.make.textContent = "Create GIF";
      endBar(els.prog);
      /* Same promise as every other tool: fall back to on-device
         processing automatically, and say plainly where it ran. */
      showMsg("Cloud processing did not complete. Making the GIF on your device instead…", "info");
      fellBackFromCloud = true;
      fallbackReentry = true;
      procEl.value = "local";
      updateProcNote();
      els.make.click();
    });
  }

  els.download.addEventListener("click", function () {
    if (lastBlob) downloadBlob(lastBlob, "animation.gif");
  });

})();
