/* cursor.js – logo.png cursor trail */
(function(){
  var MAX = 15;          // particles alive at once
  var SIZE = 24;         // px
  var LIFETIME = 600;    // ms before full fade
  var INTERVAL = 50;     // ms between spawns while moving
  var pool = [];
  var last = 0;

  function spawn(x, y){
    var el = document.createElement('img');
    el.src = 'assets/logo.png';
    el.className = 'cursor-trail';
    el.style.left = x - SIZE/2 + 'px';
    el.style.top  = y - SIZE/2 + 'px';
    el.style.width = SIZE + 'px';
    el.style.height = SIZE + 'px';
    document.body.appendChild(el);
    pool.push({el: el, born: Date.now()});
    if(pool.length > MAX){
      var old = pool.shift();
      old.el.remove();
    }
  }

  function tick(){
    var now = Date.now();
    while(pool.length && now - pool[0].born > LIFETIME){
      pool.shift().el.remove();
    }
    pool.forEach(function(p){
      var age = (now - p.born) / LIFETIME;
      p.el.style.opacity = 1 - age;
      p.el.style.transform = 'scale(' + (1 - age*0.4) + ') rotate(' + (age*120) + 'deg)';
    });
    requestAnimationFrame(tick);
  }

  document.addEventListener('mousemove', function(e){
    var now = Date.now();
    if(now - last < INTERVAL) return;
    last = now;
    spawn(e.pageX, e.pageY);
  });

  requestAnimationFrame(tick);
})();
