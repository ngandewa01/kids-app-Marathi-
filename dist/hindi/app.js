(function () {
  'use strict';

  // window.APP_CONFIG is written by scripts/build.js for each language.
  var cfg = window.APP_CONFIG;
  var ui = cfg.ui;
  var root = document.getElementById('app');

  var state = {
    screen: 'home',     // home | categories | learn | quiz | result
    mode: null,         // learn | quiz (chosen on the categories screen)
    category: null,
    queue: [],
    index: 0,
    score: 0,
    options: [],
    answered: false,
    eliminated: [],
    wrongTries: 0,
    feedback: ''
  };

  function h(tag, props, children) {
    var node = document.createElement(tag);
    Object.keys(props || {}).forEach(function (key) {
      var value = props[key];
      if (value === false || value === null || value === undefined) return;
      if (key === 'className') node.className = value;
      else if (key.indexOf('on') === 0) node.addEventListener(key.slice(2).toLowerCase(), value);
      else if (value === true) node.setAttribute(key, '');
      else node.setAttribute(key, value);
    });
    (children || []).forEach(function (child) {
      if (child === null || child === undefined || child === false) return;
      node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
    });
    return node;
  }

  // Text-to-speech in the app's language. Silently does nothing if the device has no voice.
  // Speaks text in the app's language. Set queue to add to what is already being spoken.
  function speak(text, queue) {
    try {
      if (!('speechSynthesis' in window)) return;
      if (!queue) window.speechSynthesis.cancel();
      var utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = cfg.lang;
      utterance.rate = 0.85;
      window.speechSynthesis.speak(utterance);
    } catch (e) {
      // Speech is optional; the app works without it.
    }
  }

  // A letter is said on its own, then its word, so the two don't run together.
  function speakItem(item) {
    if (item.symbol && (item.image || item.emoji)) {
      speak(item.symbol, false);
      speak(item.name, true);
    } else {
      speak(item.name, false);
    }
  }

  // Short sound effects made with the Web Audio API. Browsers allow sound only after a tap,
  // which is always the case here.
  var audioCtx = null;
  function tone(freq, start, dur, type) {
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      var osc = audioCtx.createOscillator();
      var gain = audioCtx.createGain();
      var t = audioCtx.currentTime + (start || 0);
      osc.type = type || 'sine';
      osc.frequency.value = freq;
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.25, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch (e) {
      // Sound is optional.
    }
  }
  function sfxPop() { tone(660, 0, 0.12, 'triangle'); tone(990, 0.05, 0.1, 'sine'); }
  function sfxCheer() { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, i * 0.12, 0.18, 'triangle'); }); }
  function sfxOops() { tone(330, 0, 0.25, 'sine'); tone(262, 0.18, 0.3, 'sine'); }
  function sfxFanfare() { [523, 523, 523, 659, 784].forEach(function (f, i) { tone(f, i * 0.16, 0.22, 'square'); }); }

  function shuffle(list) {
    var a = list.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function findCategory(id) {
    return cfg.categories.filter(function (c) { return c.id === id; })[0];
  }

  function go(screen, patch) {
    Object.assign(state, { screen: screen }, patch || {});
    render();
  }

  function backButton(target, patch) {
    return h('button', { className: 'back', type: 'button', onClick: function () { go(target, patch); } },
      ['← ' + ui.back]);
  }

  function homeView() {
    return h('section', { className: 'home' }, [
      h('p', { className: 'welcome' }, [ui.welcome]),
      h('button', { className: 'big', type: 'button', onClick: function () { go('categories', { mode: 'learn' }); } },
        ['📖 ' + ui.learn]),
      h('button', { className: 'big alt', type: 'button', onClick: function () { go('categories', { mode: 'quiz' }); } },
        ['🎯 ' + ui.quiz])
    ]);
  }

  function categoriesView() {
    return h('section', null, [
      backButton('home'),
      h('h2', null, [ui.chooseCategory]),
      h('div', { className: 'grid cats' }, cfg.categories.map(function (cat) {
        return h('button', {
          className: 'cat', type: 'button',
          onClick: function () {
            if (state.mode === 'learn') go('learn', { category: cat.id });
            else startQuiz(cat.id);
          }
        }, [
          h('span', { className: 'cat-emoji', 'aria-hidden': 'true' }, [cat.emoji]),
          h('span', null, [cat.title])
        ]);
      }))
    ]);
  }

  function learnView() {
    var cat = findCategory(state.category);
    return h('section', null, [
      backButton('categories'),
      h('h2', null, [cat.title]),
      h('div', { className: 'grid items' }, cat.items.map(function (item) {
        return h('button', {
          className: 'card', type: 'button',
          onClick: function () { sfxPop(); speakItem(item); }
        }, [
          item.symbol && hasPicture(item) ? h('div', { className: 'symbol' }, [item.symbol]) : null,
          pictureNode(item, ''),
          !hasPicture(item) && item.symbol ? h('div', { className: 'symbol hero' }, [item.symbol]) : null,
          h('div', { className: 'name' }, [item.name]),
          h('div', { className: 'listen' }, ['🔊 ' + ui.listen])
        ]);
      }))
    ]);
  }

  // A picture is an image file when the build found one, otherwise the emoji.
  function hasPicture(item) {
    return Boolean(item.image || item.emoji);
  }

  function pictureNode(item, extraClass) {
    if (item.image) {
      return h('img', { className: 'pic ' + extraClass, src: item.image, alt: '' });
    }
    return item.emoji ? h('div', { className: 'emoji ' + extraClass }, [item.emoji]) : null;
  }

  function startQuiz(categoryId) {
    var cat = findCategory(categoryId);
    Object.assign(state, {
      category: categoryId,
      queue: shuffle(cat.items),
      index: 0,
      score: 0
    });
    prepareQuestion();
    go('quiz');
  }

  // Sets up the answer buttons for the current question. Wrong answers are removed as they are tried.
  function prepareQuestion() {
    var cat = findCategory(state.category);
    var item = state.queue[state.index];
    var others = shuffle(cat.items.filter(function (i) { return i.id !== item.id; })).slice(0, 2);
    state.options = shuffle([item].concat(others));
    state.answered = false;
    state.eliminated = [];
    state.feedback = '';
    state.wrongTries = 0;
  }

  function choose(option) {
    if (state.answered || state.eliminated.indexOf(option.id) !== -1) return;
    var item = state.queue[state.index];
    if (option.id === item.id) {
      sfxCheer();
      state.answered = true;
      if (state.wrongTries === 0) state.score += 1;
      state.feedback = ui.correct;
      speak(item.name);
    } else {
      sfxOops();
      state.wrongTries += 1;
      state.eliminated.push(option.id);
      state.feedback = ui.tryAgain;
    }
    render();
  }

  function nextQuestion() {
    state.index += 1;
    if (state.index >= state.queue.length) {
      go('result');
      return;
    }
    prepareQuestion();
    render();
  }

  function quizView() {
    var item = state.queue[state.index];
    var promptNode = hasPicture(item)
      ? pictureNode(item, 'hero')
      : h('div', { className: 'symbol hero' }, [item.symbol]);

    return h('section', null, [
      backButton('categories'),
      h('p', { className: 'progress' }, [
        (state.index + 1) + ' / ' + state.queue.length + '   ·   ' + ui.score + ': ' + state.score
      ]),
      h('h2', null, [ui.whichIsIt]),
      h('button', {
        className: 'prompt', type: 'button',
        onClick: function () { speak(item.name); }
      }, [promptNode, h('span', { className: 'listen' }, ['🔊 ' + ui.listen])]),
      h('div', { className: 'grid opts' }, state.options.map(function (opt) {
        var cls = 'opt';
        if (state.answered && opt.id === item.id) cls += ' right';
        return h('button', {
          className: cls, type: 'button',
          disabled: state.eliminated.indexOf(opt.id) !== -1,
          onClick: function () { choose(opt); }
        }, [opt.name]);
      })),
      h('p', {
        className: 'feedback' + (state.answered ? ' ok' : ''),
        role: 'status'
      }, [state.feedback]),
      state.answered
        ? h('button', { className: 'big next', type: 'button', onClick: nextQuestion }, [ui.next + ' →'])
        : null
    ]);
  }

  function resultView() {
    var total = state.queue.length;
    sfxFanfare();
    return h('section', { className: 'result' }, [
      h('div', { className: 'trophy', 'aria-hidden': 'true' }, ['🏆']),
      h('h2', null, [ui.finished]),
      h('p', { className: 'score' }, [ui.score + ': ' + state.score + ' / ' + total]),
      h('button', {
        className: 'big', type: 'button',
        onClick: function () { startQuiz(state.category); }
      }, ['🔁 ' + ui.playAgain]),
      h('button', {
        className: 'big alt', type: 'button',
        onClick: function () { go('home'); }
      }, ['🏠 ' + ui.home])
    ]);
  }

  var views = {
    home: homeView,
    categories: categoriesView,
    learn: learnView,
    quiz: quizView,
    result: resultView
  };

  function render() {
    root.innerHTML = '';
    root.appendChild(views[state.screen]());
    window.scrollTo(0, 0);
  }

  document.querySelector('[data-home]').addEventListener('click', function () { go('home'); });
  render();
})();
