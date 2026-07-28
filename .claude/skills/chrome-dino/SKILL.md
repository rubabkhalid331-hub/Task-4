# Chrome Dino Game Skill

## Purpose

Build a faithful recreation of the Google Chrome Offline Dinosaur (T-Rex Runner) game using HTML, CSS, and vanilla JavaScript.

## When to Use

Use this skill whenever the user asks to:

- Build a Chrome Dino game.
- Create an offline dinosaur game.
- Create a T-Rex Runner clone.
- Improve an existing Dino game.
- Add new features to a Dino game.
- Fix bugs or refactor a Dino game.

## Requirements

- Use only HTML, CSS, and vanilla JavaScript.
- Separate HTML, CSS, and JavaScript into different files.
- Write clean, beginner-friendly code.
- Use meaningful variable and function names.
- Add comments for important logic.
- Do not use external game engines or frameworks.

## Gameplay

Implement the classic Chrome Dino gameplay:

- The dinosaur runs automatically.
- The player controls jumping using:
  - Spacebar
  - Up Arrow
- Duck using:
  - Down Arrow
- Only allow jumping when the dinosaur is on the ground.
- Prevent double jumping unless explicitly requested.

## Obstacles

Include:

- Small cactus
- Large cactus
- Flying pterodactyl

Requirements:

- Spawn obstacles randomly.
- Increase obstacle frequency as the score increases.
- Never allow impossible obstacle combinations.
- Remove obstacles after they leave the screen.

## Physics

Implement realistic movement:

- Gravity
- Jump velocity
- Smooth landing
- Frame-independent movement when possible

## Difficulty

Increase difficulty gradually.

Examples:

- Increase running speed.
- Increase obstacle frequency.
- Increase flying enemy frequency.

Do not make the game unfair.

## Score System

Include:

- Current score
- High score
- High score stored using localStorage

Increase score continuously while the player survives.

## Game States

Implement:

- Start Screen
- Playing
- Paused
- Game Over
- Restart

## Controls

Keyboard:

- Space → Jump
- Up Arrow → Jump
- Down Arrow → Duck
- P → Pause/Resume (optional)

## Graphics



Use one of the following:
- Simple HTML div elements with CSS styling
- PNG images if artwork is needed

Keep the graphics simple, beginner-friendly, and easy to understand.

Do not copy Google's copyrighted assets exactly. Create original artwork inspired by the classic style.

## Animation

Use:

- requestAnimationFrame()

Avoid setInterval for the main game loop.

Animations should include:

- Running animation
- Jump animation
- Duck animation
- Bird wing animation
- Ground scrolling
- Cloud movement

## Audio

If requested:

- Jump sound
- Score milestone sound
- Collision sound

Allow sounds to be muted.

## Architecture

Organize the code into reusable functions.

Suggested functions:

- initializeGame()
- startGame()
- resetGame()
- updateGame()
- drawGame()
- handleInput()
- updatePlayer()
- updateObstacles()
- createObstacle()
- detectCollision()
- updateScore()
- updateDifficulty()
- saveHighScore()
- loadHighScore()
- gameOver()

## Code Style

Always:

- Use const and let.
- Avoid unnecessary global variables.
- Keep functions focused on one responsibility.
- Write readable, modular code.

## Error Prevention

Ensure:

- Only one animation loop runs at a time.
- Restart completely resets the game.
- Collision detection is accurate.
- Obstacles are removed after leaving the screen.
- Jumping cannot break game physics.
- High score always saves correctly.

## Performance

Optimize for smooth gameplay.

Avoid:

- Memory leaks
- Unnecessary DOM updates
- Expensive calculations every frame

Use Canvas efficiently.

## Responsive Design

Support:

- Desktop
- Tablet
- Mobile

On mobile:

- Add a Jump button or touch controls.
- Scale the game appropriately.

## Optional Features

If requested, support:

- Difficulty selection
- Different dinosaur skins
- Themes
- Weather effects
- Achievements
- Power-ups
- Pause menu
- Countdown before starting
- Fullscreen mode

## Acceptance Criteria

Before finishing, verify:

- ✓ Dinosaur runs smoothly.
- ✓ Jump physics feel natural.
- ✓ Duck works correctly.
- ✓ Obstacles spawn properly.
- ✓ Collision detection is accurate.
- ✓ Score increases correctly.
- ✓ High score is saved.
- ✓ Speed increases gradually.
- ✓ Game Over works.
- ✓ Restart works correctly.
- ✓ Only one game loop exists.
- ✓ Code is clean and well commented.

## Example Requests

- Build a Chrome Dino game.
- Add flying birds.
- Improve jump physics.
- Add mobile touch controls.
- Add sound effects.
- Add a pause menu.
- Add a day/night cycle.
- Optimize game performance.
- Refactor the code into modules.
