/**
 * Patient-facing chat intake simulator — a simplified stand-in for SRHIN's
 * WhatsApp chatbot. One question at a time, plain language, no lab values.
 * On completion it builds a patient record (via CRN.PatientFactory) and
 * saves it through CRN.Store, so the CHW dashboard immediately shows it.
 */
window.CRN = window.CRN || {};

CRN.ChatIntake = (function () {
  const U = CRN.Utils;
  let answers = {};
  let savedPatient = null;

  function el(id) {
    return document.getElementById(id);
  }

  function scrollToBottom() {
    const log = el('chat-log');
    log.scrollTop = log.scrollHeight;
  }

  function appendBot(text) {
    const log = el('chat-log');
    const div = document.createElement('div');
    div.className = 'chat-bubble chat-bubble--bot';
    div.innerHTML = text;
    log.appendChild(div);
    scrollToBottom();
  }

  function appendUser(text) {
    const log = el('chat-log');
    const div = document.createElement('div');
    div.className = 'chat-bubble chat-bubble--user';
    div.textContent = text;
    log.appendChild(div);
    scrollToBottom();
  }

  function clearInputArea() {
    el('chat-input-area').innerHTML = '';
  }

  function renderButtons(options, onPick) {
    const area = el('chat-input-area');
    area.innerHTML = '';
    const wrap = document.createElement('div');
    wrap.className = 'chat-choice-group';
    options.forEach((opt) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn--choice';
      btn.textContent = opt.label;
      btn.addEventListener('click', () => {
        appendUser(opt.label);
        clearInputArea();
        onPick(opt.value);
      });
      wrap.appendChild(btn);
    });
    area.appendChild(wrap);
  }

  function askChoice(prompt, options, onPick) {
    appendBot(prompt);
    renderButtons(options, onPick);
  }

  function askConfirm(prompt, onPick) {
    askChoice(prompt, [{ label: 'Yes', value: true }, { label: 'No', value: false }], onPick);
  }

  function askMultiChoice(prompt, options, onSubmit) {
    appendBot(prompt);
    const area = el('chat-input-area');
    area.innerHTML = '';
    const wrap = document.createElement('div');
    wrap.className = 'chat-choice-group chat-choice-group--multi';
    const checked = new Set();
    options.forEach((opt) => {
      const label = document.createElement('label');
      label.className = 'chat-checkbox';
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.value = opt.value;
      input.addEventListener('change', () => {
        if (input.checked) checked.add(opt.value);
        else checked.delete(opt.value);
      });
      label.appendChild(input);
      label.appendChild(document.createTextNode(' ' + opt.label));
      wrap.appendChild(label);
    });
    const submitBtn = document.createElement('button');
    submitBtn.type = 'button';
    submitBtn.className = 'btn btn--primary chat-choice-group__submit';
    submitBtn.textContent = 'Continue';
    submitBtn.addEventListener('click', () => {
      const selectedLabels = options.filter((o) => checked.has(o.value)).map((o) => o.label);
      appendUser(selectedLabels.length ? selectedLabels.join(', ') : 'None of these');
      clearInputArea();
      onSubmit(Array.from(checked));
    });
    area.appendChild(wrap);
    area.appendChild(submitBtn);
  }

  function askInput(prompt, { type = 'text', placeholder = '', min, max, validate, skippable = false } = {}, onSubmit) {
    appendBot(prompt);
    const area = el('chat-input-area');
    area.innerHTML = '';
    const form = document.createElement('form');
    form.className = 'chat-input-form';
    const input = document.createElement('input');
    input.type = type;
    input.placeholder = placeholder;
    if (min != null) input.min = min;
    if (max != null) input.max = max;
    input.required = !skippable;
    const errorEl = document.createElement('div');
    errorEl.className = 'chat-input-error';

    form.appendChild(input);
    const submitBtn = document.createElement('button');
    submitBtn.type = 'submit';
    submitBtn.className = 'btn btn--primary';
    submitBtn.textContent = 'Send';
    form.appendChild(submitBtn);

    if (skippable) {
      const skipBtn = document.createElement('button');
      skipBtn.type = 'button';
      skipBtn.className = 'btn btn--ghost';
      skipBtn.textContent = 'Skip';
      skipBtn.addEventListener('click', () => {
        appendUser('(skipped)');
        clearInputArea();
        onSubmit(null);
      });
      form.appendChild(skipBtn);
    }

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const raw = input.value.trim();
      if (!raw && skippable) {
        appendUser('(skipped)');
        clearInputArea();
        onSubmit(null);
        return;
      }
      if (validate) {
        const err = validate(raw);
        if (err) {
          errorEl.textContent = err;
          if (!form.contains(errorEl)) form.appendChild(errorEl);
          return;
        }
      }
      appendUser(raw);
      clearInputArea();
      onSubmit(raw);
    });

    area.appendChild(form);
    input.focus();
  }

  // ---- Step chain -------------------------------------------------------

  function start() {
    answers = {
      diet_pattern: {},
      prior_bp_glucose: {},
      symptoms: {},
    };
    savedPatient = null;
    el('chat-log').innerHTML = '';
    el('chat-result').innerHTML = '';
    el('chat-result').hidden = true;
    appendBot("Hi! I'm the SRHIN health check-in assistant. I'll ask a few quick questions to understand your health risk — it only takes a couple of minutes. Nothing here is a diagnosis, and your answers stay with your local health worker.");
    stepName();
  }

  function stepName() {
    askInput("First, what's your name?", { placeholder: 'e.g. Amina Yusuf' }, (val) => {
      answers.name = val;
      stepAge();
    });
  }

  function stepAge() {
    askInput(`Thanks, ${answers.name}. How old are you?`, {
      type: 'number', placeholder: 'Age in years', min: 1, max: 120,
      validate: (v) => (!/^\d+$/.test(v) || +v < 1 || +v > 120 ? 'Please enter a valid age (1–120).' : null),
    }, (val) => {
      answers.age = parseInt(val, 10);
      stepSex();
    });
  }

  function stepSex() {
    askChoice('And are you male or female?', [
      { label: 'Male', value: 'male' },
      { label: 'Female', value: 'female' },
    ], (val) => {
      answers.sex = val;
      stepContact();
    });
  }

  function stepContact() {
    askInput('What phone number (or contact reference) can your health worker use to reach you? This is just a demo — no real number is needed.', {
      placeholder: 'e.g. 080-XXX-1234', skippable: true,
    }, (val) => {
      answers.phone_or_contact_ref = val || 'not provided (mock)';
      stepCatchment();
    });
  }

  function stepCatchment() {
    askChoice('Which catchment area / community health worker are you registered with?',
      CRN.Catchments.map((c) => ({ label: c.label, value: c.id })),
      (val) => {
        answers.catchment_or_chw_id = val;
        stepFamilyHistory();
      });
  }

  function stepFamilyHistory() {
    askChoice('Does anyone in your close family — parents, siblings — have diabetes or high blood pressure?', [
      { label: 'No one that I know of', value: 'none' },
      { label: 'One parent or sibling', value: 'one' },
      { label: 'More than one relative', value: 'multiple' },
    ], (val) => {
      answers.family_history = val;
      stepBodyMeasureChoice();
    });
  }

  function stepBodyMeasureChoice() {
    askChoice('Next, body size. Do you know your weight and height, or your waist size?', [
      { label: 'I know my weight & height', value: 'bmi' },
      { label: 'I know my waist size (cm)', value: 'waist' },
      { label: "I'm not sure / skip this", value: 'skip' },
    ], (val) => {
      if (val === 'bmi') stepBmiWeight();
      else if (val === 'waist') stepWaist();
      else {
        answers.bmi_or_waist = { type: 'unknown', value: null };
        stepActivity();
      }
    });
  }

  function stepBmiWeight() {
    askInput('What is your weight in kilograms (kg)?', {
      type: 'number', placeholder: 'e.g. 70',
      validate: (v) => (!v || +v <= 0 || +v > 300 ? 'Please enter a weight in kg.' : null),
    }, (val) => {
      answers._weightKg = parseFloat(val);
      stepBmiHeight();
    });
  }

  function stepBmiHeight() {
    askInput('And your height in centimetres (cm)?', {
      type: 'number', placeholder: 'e.g. 165',
      validate: (v) => (!v || +v <= 0 || +v > 250 ? 'Please enter a height in cm.' : null),
    }, (val) => {
      const heightM = parseFloat(val) / 100;
      const bmi = answers._weightKg / (heightM * heightM);
      answers.bmi_or_waist = { type: 'bmi', value: Math.round(bmi * 10) / 10 };
      stepActivity();
    });
  }

  function stepWaist() {
    askInput('What is your waist size in centimetres, measured around your belly button?', {
      type: 'number', placeholder: 'e.g. 90',
      validate: (v) => (!v || +v <= 0 || +v > 250 ? 'Please enter a waist size in cm.' : null),
    }, (val) => {
      answers.bmi_or_waist = { type: 'waist', value: parseFloat(val) };
      stepActivity();
    });
  }

  function stepActivity() {
    askChoice('How much physical activity do you usually get?', [
      { label: 'Regular — most days of the week', value: 'regular' },
      { label: 'Occasional — a few times a week', value: 'occasional' },
      { label: 'Rarely / mostly sitting (sedentary)', value: 'sedentary' },
    ], (val) => {
      answers.activity_level = val;
      stepDietFried();
    });
  }

  function stepDietFried() {
    askChoice('How often do you eat fried or oily food?', [
      { label: 'Rarely', value: 'rarely' },
      { label: 'Sometimes', value: 'sometimes' },
      { label: 'Often', value: 'often' },
    ], (val) => {
      answers.diet_pattern.friedFood = val;
      stepDietSugary();
    });
  }

  function stepDietSugary() {
    askChoice('How often do you drink sugary drinks (soft drinks, sweetened juice, etc.)?', [
      { label: 'Rarely', value: 'rarely' },
      { label: 'Sometimes', value: 'sometimes' },
      { label: 'Often', value: 'often' },
    ], (val) => {
      answers.diet_pattern.sugaryDrinks = val;
      stepDietFruitVeg();
    });
  }

  function stepDietFruitVeg() {
    askChoice('How often do you eat fruit or vegetables?', [
      { label: 'Most days', value: 'daily' },
      { label: 'Some days', value: 'someDays' },
      { label: 'Rarely', value: 'rarely' },
    ], (val) => {
      answers.diet_pattern.fruitVeg = val;
      stepPriorReadings();
    });
  }

  function stepPriorReadings() {
    askChoice('Have you ever had your blood pressure or blood sugar checked before?', [
      { label: 'Never checked', value: 'none' },
      { label: 'Checked — results were normal', value: 'normal' },
      { label: 'Checked — blood pressure was high', value: 'elevatedBP' },
      { label: 'Checked — blood sugar was high', value: 'elevatedGlucose' },
      { label: 'Checked — both were high', value: 'both' },
    ], (val) => {
      const map = {
        none: { bp: 'unknown', glucose: 'unknown' },
        normal: { bp: 'normal', glucose: 'normal' },
        elevatedBP: { bp: 'elevated', glucose: 'unknown' },
        elevatedGlucose: { bp: 'unknown', glucose: 'elevated' },
        both: { bp: 'elevated', glucose: 'elevated' },
      };
      answers.prior_bp_glucose = map[val];
      stepSymptoms();
    });
  }

  function stepSymptoms() {
    askMultiChoice('Are you currently experiencing any of these? (choose any that apply)', [
      { label: 'Frequent urination or excessive thirst', value: 'polyuria' },
      { label: 'Headaches', value: 'headaches' },
      { label: 'Unusual tiredness', value: 'fatigue' },
      { label: 'Blurred vision', value: 'blurredVision' },
    ], (selected) => {
      const symptoms = {};
      selected.forEach((s) => (symptoms[s] = true));
      answers.symptoms = symptoms;
      stepScreeningHistory();
    });
  }

  function stepScreeningHistory() {
    askChoice('Last question about your history — when were you last screened for blood pressure or diabetes at a clinic?', [
      { label: 'Never been screened', value: 'never' },
      { label: 'Within the last year', value: 'recent' },
      { label: 'More than a year ago', value: 'overdue' },
    ], (val) => {
      if (val === 'never') {
        answers.last_screening_date = null;
        stepConsent();
      } else {
        answers._screeningChoice = val;
        stepScreeningDate(val);
      }
    });
  }

  function stepScreeningDate(choice) {
    askInput('Do you know the approximate date? (You can skip this and we\'ll use your answer above.)', {
      type: 'date', skippable: true,
    }, (val) => {
      if (val) {
        answers.last_screening_date = val;
      } else {
        answers.last_screening_date = choice === 'recent' ? U.isoDaysAgo(180) : U.isoDaysAgo(548);
      }
      stepConsent();
    });
  }

  function stepConsent() {
    askConfirm('Last thing: is it okay for your local health worker to keep this information on file to follow up with you? (This is a demo — no real record is created.)', (val) => {
      answers.consent_flag = val;
      finish();
    });
  }

  function finish() {
    if (!answers.consent_flag) {
      appendBot("No problem — we won't save this information. You can restart anytime if you change your mind.");
      const area = el('chat-input-area');
      area.innerHTML = '';
      const restartBtn = document.createElement('button');
      restartBtn.type = 'button';
      restartBtn.className = 'btn btn--primary';
      restartBtn.textContent = 'Start over';
      restartBtn.addEventListener('click', start);
      area.appendChild(restartBtn);
      return;
    }

    const patient = CRN.Store.add(answers);
    savedPatient = patient;

    appendBot(`Thank you, ${answers.name}! Here's what we found:`);
    clearInputArea();

    const result = el('chat-result');
    result.hidden = false;
    result.innerHTML = `
      <div class="chat-result-card tier-block--${patient.risk_tier.toLowerCase()}">
        <div class="chat-result-card__tier">
          <span class="tier-badge tier-badge--${patient.risk_tier.toLowerCase()}">${patient.risk_tier} risk</span>
          <span>${patient.risk_score} pts</span>
        </div>
        <p><strong>Top contributing factors:</strong> ${patient.top_factors.length ? U.escapeHtml(patient.top_factors.join('; ')) : 'None significant'}</p>
        <p><strong>Screening status:</strong> ${U.escapeHtml(patient.screening_status)}</p>
        <p><strong>Recommended action:</strong> ${U.escapeHtml(patient.recommended_action)}</p>
      </div>
      <div class="chat-result-actions">
        <button class="btn btn--primary" id="chat-add-another">Add another patient</button>
        <button class="btn btn--ghost" id="chat-view-dashboard">View on CHW dashboard</button>
      </div>
    `;
    el('chat-add-another').addEventListener('click', start);
    el('chat-view-dashboard').addEventListener('click', () => CRN.Main.showView('dashboard'));
  }

  function render() {
    const container = el('view-intake');
    container.innerHTML = `
      <h2 class="view-title">Patient Chat Intake</h2>
      <p class="view-subtitle">Simulates a WhatsApp-style conversation. Answers feed straight into the risk engine and appear on the CHW dashboard.</p>
      <div class="chat-window">
        <div class="chat-log" id="chat-log"></div>
        <div class="chat-result" id="chat-result" hidden></div>
        <div class="chat-input-area" id="chat-input-area"></div>
      </div>
    `;
    start();
  }

  return { render, start, getSavedPatient: () => savedPatient };
})();
