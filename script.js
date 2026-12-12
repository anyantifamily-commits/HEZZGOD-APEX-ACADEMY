

/* =========================================
   HEZZGOD APEX ACADEMY
   SUPABASE ACCESS-CODE SYSTEM
========================================= */

(() => {
  "use strict";

  const examData = {
    medical: {
      title: "Medical Courses — JAMB Mock",
      text: "Enter the access code provided to you by Hezzgod Apex Academy."
    },

    engineering: {
      title: "Engineering Courses — JAMB Mock",
      text: "Enter the access code provided to you by Hezzgod Apex Academy."
    },

    novel: {
      title: "JAMB Recommended Novel — CBT Practice",
      text: "Enter the access code provided to you by Hezzgod Apex Academy."
    }
  };

  const $ = id => document.getElementById(id);

  const modal = $("examModal");
  const modalTitle = $("modalTitle");
  const modalText = $("modalText");
  const accessCodeInput = $("accessCode");
  const codeError = $("codeError");
  const menuBtn = $("menuBtn");
  const navMenu = $("navMenu");

  let supabaseClient = null;
  let currentExam = "";
  let verifying = false;

  /* =========================================
     INITIALIZE SUPABASE SAFELY
  ========================================= */

  function initializeSupabase() {
    try {
      if (!window.supabase ||
          typeof window.supabase.createClient !== "function") {
        console.error("Supabase library did not load.");
        return false;
      }

      if (!window.HAA_SUPABASE_URL ||
          !window.HAA_SUPABASE_PUBLISHABLE_KEY) {
        console.error("Supabase configuration is missing.");
        return false;
      }

      supabaseClient = window.supabase.createClient(
        window.HAA_SUPABASE_URL,
        window.HAA_SUPABASE_PUBLISHABLE_KEY
      );

      return true;

    } catch (error) {
      console.error("Supabase initialization error:", error);
      return false;
    }
  }

  /* =========================================
     OPEN EXAM ACCESS WINDOW
  ========================================= */

  function openExam(type) {
    if (!examData[type]) {
      console.error("Invalid examination:", type);
      return;
    }

    currentExam = type;

    modalTitle.textContent = examData[type].title;
    modalText.textContent = examData[type].text;

    accessCodeInput.value = "";
    accessCodeInput.disabled = false;

    codeError.classList.remove("show");

    modal.classList.add("show");
    modal.setAttribute("aria-hidden", "false");

    setTimeout(() => {
      accessCodeInput.focus();
    }, 150);
  }

  /* =========================================
     CLOSE EXAM ACCESS WINDOW
  ========================================= */

  function closeExam() {
    if (verifying) return;

    modal.classList.remove("show");
    modal.setAttribute("aria-hidden", "true");

    accessCodeInput.value = "";
    codeError.classList.remove("show");

    currentExam = "";
  }

  /* =========================================
     DISPLAY ACCESS-CODE ERRORS
  ========================================= */

  function showCodeError(message) {
    codeError.textContent = message;
    codeError.classList.add("show");
  }

  /* =========================================
     VERIFY ACCESS CODE WITH SUPABASE
  ========================================= */

  async function verifyAccessCode() {
    if (verifying) return;

    const entered = accessCodeInput.value
      .trim()
      .toUpperCase();

    if (!entered) {
      showCodeError("Please enter your access code.");
      return;
    }

    if (!currentExam || !examData[currentExam]) {
      showCodeError("Please select an examination again.");
      return;
    }

    if (!supabaseClient) {
      showCodeError(
        "Connection to the examination server failed. Please reload the page and try again."
      );
      return;
    }

    const button = modal.querySelector(
      ".modal-actions .btn.primary"
    );

    const originalText = button
      ? button.textContent
      : "VERIFY & CONTINUE";

    verifying = true;
    accessCodeInput.disabled = true;

    if (button) {
      button.disabled = true;
      button.textContent = "VERIFYING...";
    }

    codeError.classList.remove("show");

    try {
      const { data, error } = await supabaseClient.rpc(
        "haa_redeem_code",
        {
          p_code: entered,
          p_exam: currentExam
        }
      );

      if (error) {
        console.error("ACCESS VERIFICATION ERROR:", error);
        throw error;
      }

      console.log("ACCESS VERIFICATION RESPONSE:", data);

      /*
        A successful RPC may return null if the
        database function returns void.

        Therefore, only explicit false or an
        explicit unsuccessful JSON response
        should be treated as failure.
      */

      if (
        data === false ||
        data?.ok === false
      ) {
        throw new Error(
          "Invalid, used, revoked or incorrect examination code."
        );
      }

      // Store examination authorization.
      sessionStorage.setItem(
        "haa_exam_type",
        currentExam
      );

      sessionStorage.setItem(
        "haa_access_verified",
        "true"
      );

      sessionStorage.setItem(
        "haa_redeemed_code",
        entered
      );

      // Open examination instructions.
      window.location.href = "exam.html";

    } catch (error) {
      console.error("CODE VERIFICATION FAILED:", error);

      showCodeError(
        "Access code could not be verified. Check that it is correct, unused and belongs to this examination."
      );

      accessCodeInput.disabled = false;
      accessCodeInput.select();

    } finally {
      verifying = false;

      if (button) {
        button.disabled = false;
        button.textContent = originalText;
      }
    }
  }

  /* =========================================
     MOBILE NAVIGATION
  ========================================= */

  menuBtn?.addEventListener("click", () => {
    navMenu?.classList.toggle("open");
  });

  document.querySelectorAll("nav a").forEach(link => {
    link.addEventListener("click", () => {
      navMenu?.classList.remove("open");
    });
  });

  /* =========================================
     ACCESS WINDOW EVENTS
  ========================================= */

  accessCodeInput?.addEventListener("keydown", event => {
    if (event.key === "Enter") {
      verifyAccessCode();
    }
  });

  modal?.addEventListener("click", event => {
    if (event.target === modal) {
      closeExam();
    }
  });

  document.addEventListener("keydown", event => {
    if (
      event.key === "Escape" &&
      modal?.classList.contains("show")
    ) {
      closeExam();
    }
  });

  /* =========================================
     EXPOSE FUNCTIONS TO HTML BUTTONS
  ========================================= */

  window.openExam = openExam;
  window.closeExam = closeExam;
  window.verifyAccessCode = verifyAccessCode;

  /* =========================================
     START
  ========================================= */

  const connected = initializeSupabase();

  if (!connected) {
    console.warn(
      "HAA loaded, but Supabase is not connected. Exam access verification will be unavailable."
    );
  }

  console.log("HAA homepage JavaScript initialized.");

})();
