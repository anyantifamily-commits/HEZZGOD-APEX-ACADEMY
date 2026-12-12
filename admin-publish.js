
(() => {
  const $ = id => document.getElementById(id);

  const msg = (id, text, bad = false) => {
    const el = $(id);
    if (el) {
      el.textContent = text;
      el.classList.toggle('error', bad);
    }
  };

  const names = {
    medical: 'Medical Courses',
    engineering: 'Engineering Courses',
    novel: 'JAMB Novel'
  };

  let supabase = null;
  let latestCode = '';
  let allCodes = [];

  function showFatal(text) {
    msg('loginMessage', text, true);
    $('loginPanel')?.classList.remove('hidden');
  }

  function normalizeRows(data) {
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.codes)) return data.codes;
    if (Array.isArray(data?.data)) return data.data;
    return [];
  }

  async function loadCodes() {
    $('codeList').innerHTML =
      '<div class="empty">Loading access codes...</div>';

    try {
      const { data, error } =
        await supabase.rpc('haa_list_codes');

      if (error) throw error;

      allCodes = normalizeRows(data);
      render();

    } catch (error) {
      console.error('LOAD CODES ERROR:', error);

      $('codeList').innerHTML =
        '<div class="empty">Could not load access codes.</div>';

      msg('actionMessage', error.message, true);
    }
  }

  function render() {
    const examFilter = $('filterExam').value;
    const statusFilter = $('filterStatus').value;

    const filtered = allCodes.filter(item =>
      (examFilter === 'all' ||
        (item.examination || item.exam) === examFilter) &&
      (statusFilter === 'all' ||
        item.status === statusFilter)
    );

    const host = $('codeList');
    host.innerHTML = '';

    if (!filtered.length) {
      host.innerHTML =
        '<div class="empty">No access codes match this filter.</div>';
      return;
    }

    filtered.forEach(item => {
      const row = document.createElement('div');
      row.className = 'code-item';

      const main = document.createElement('div');
      main.className = 'code-main';

      const title = document.createElement('strong');
      title.textContent = item.code || '';

      const meta = document.createElement('small');
      const exam = item.examination || item.exam || 'unknown';

      meta.textContent =
        (names[exam] || exam) +
        (item.student ? ' · ' + item.student : '') +
        ' · ' +
        new Date(item.created_at || Date.now()).toLocaleString();

      const status = document.createElement('span');
      status.className = 'status ' + (item.status || '');
      status.textContent = item.status || 'unknown';

      main.append(title, meta, status);
      row.append(main);

      if (item.status === 'unused') {
        const button = document.createElement('button');
        button.className = 'revoke';
        button.textContent = 'Revoke';

        button.addEventListener('click', () =>
          revoke(item.code, button)
        );

        row.append(button);
      }

      host.append(row);
    });
  }

  async function login() {
    const email = $('adminEmail').value.trim();
    const password = $('adminPassword').value;

    if (!email || !password) {
      msg(
        'loginMessage',
        'Enter your administrator email and password.',
        true
      );
      return;
    }

    const button = $('loginBtn');
    button.disabled = true;
    button.textContent = 'SIGNING IN...';

    msg('loginMessage', 'Connecting to Supabase...');

    try {
      if (!supabase) {
        throw new Error('Supabase has not initialized.');
      }

      const { data, error } =
        await supabase.auth.signInWithPassword({
          email,
          password
        });

      if (error) throw error;

      if (!data?.session) {
        throw new Error('No login session returned.');
      }

      $('adminPassword').value = '';

      msg('loginMessage', 'Signed in successfully.');

      await showSession(data.session);

    } catch (error) {
      console.error('LOGIN ERROR:', error);

      msg(
        'loginMessage',
        error?.message ||
          'Sign-in failed. Check your internet connection.',
        true
      );

    } finally {
      button.disabled = false;
      button.textContent = 'SIGN IN';
    }
  }

  async function showSession(session) {
    if (session?.user) {
      $('loginPanel').classList.add('hidden');
      $('adminApp').classList.remove('hidden');

      $('signedInAs').textContent =
        'Signed in: ' + (session.user.email || 'Administrator');

      await loadCodes();

    } else {
      $('adminApp').classList.add('hidden');
      $('loginPanel').classList.remove('hidden');
    }
  }

  async function generate() {
    const button = $('generateBtn');

    button.disabled = true;
    button.textContent = 'GENERATING...';

    msg('actionMessage', '');

    try {
      const { data, error } =
        await supabase.rpc('haa_generate_code', {
          p_exam: $('examType').value,
          p_student: $('studentName').value.trim()
        });

      if (error) throw error;

      console.log('CODE GENERATION RESPONSE:', data);

      // Your Supabase function returns:
      // { ok: true, record: { code: "HAA-..." } }

      if (data?.ok === false) {
        throw new Error('Code generation was unsuccessful.');
      }

      latestCode =
        typeof data === 'string'
          ? data
          : (
              data?.record?.code ||
              data?.code ||
              data?.haa_generate_code ||
              ''
            );

      if (!latestCode) {
        throw new Error(
          'Supabase returned no code. Check the console response.'
        );
      }

      $('generatedCode').textContent = latestCode;
      $('generatedBox').classList.remove('hidden');

      $('copyStatus').textContent =
        'Code generated successfully. Copy it and send it to the student.';

      $('studentName').value = '';

      msg('actionMessage', 'Unique access code generated.');

      await loadCodes();

    } catch (error) {
      console.error('GENERATION ERROR:', error);

      msg('actionMessage', error.message, true);

    } finally {
      button.disabled = false;
      button.textContent = 'GENERATE UNIQUE CODE';
    }
  }

  async function revoke(code, button) {
    if (!confirm('Revoke unused code ' + code + '?')) return;

    button.disabled = true;

    try {
      const { error } = await supabase.rpc(
        'haa_revoke_code',
        { p_code: code }
      );

      if (error) throw error;

      msg('actionMessage', 'Access code revoked successfully.');

      await loadCodes();

    } catch (error) {
      console.error('REVOKE ERROR:', error);

      msg('actionMessage', error.message, true);
      button.disabled = false;
    }
  }

  async function copyLatest() {
    if (!latestCode) return;

    try {
      await navigator.clipboard.writeText(latestCode);

      $('copyStatus').textContent =
        'Copied! You can now paste it into WhatsApp.';

    } catch (error) {
      console.error('COPY ERROR:', error);

      $('copyStatus').textContent =
        'Automatic copying failed. Select the code and copy it manually.';
    }
  }

  function init() {
    if (!$('loginBtn')) return;

    if (!window.supabase?.createClient) {
      showFatal(
        'Supabase library did not load. Check your internet connection and reload.'
      );
      return;
    }

    if (
      !window.HAA_SUPABASE_URL ||
      !window.HAA_SUPABASE_PUBLISHABLE_KEY
    ) {
      showFatal(
        'Supabase configuration is missing. Check supabase-config.js.'
      );
      return;
    }

    try {
      supabase = window.supabase.createClient(
        window.HAA_SUPABASE_URL,
        window.HAA_SUPABASE_PUBLISHABLE_KEY
      );

    } catch (error) {
      showFatal(
        'Could not initialize Supabase: ' + error.message
      );
      return;
    }

    $('loginBtn').addEventListener('click', login);

    $('adminPassword').addEventListener('keydown', event => {
      if (event.key === 'Enter') login();
    });

    $('generateBtn').addEventListener('click', generate);
    $('copyBtn').addEventListener('click', copyLatest);
    $('refreshBtn').addEventListener('click', loadCodes);

    $('logoutBtn').addEventListener('click', async () => {
      const { error } = await supabase.auth.signOut();

      if (error) {
        msg('actionMessage', error.message, true);
        return;
      }

      allCodes = [];
      latestCode = '';
      await showSession(null);
    });

    $('filterExam').addEventListener('change', render);
    $('filterStatus').addEventListener('change', render);

    supabase.auth.getSession()
      .then(({ data, error }) => {
        if (error) throw error;
        return showSession(data?.session || null);
      })
      .catch(error => {
        showFatal(
          'Could not check login session: ' + error.message
        );
      });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
