"""Rules of the online game: pure calculations, no network."""
import math
import random

WIDTH, HEIGHT = 800, 400
PADDLE_W, PADDLE_H, PADDLE_MARGIN = 10, 100, 10
PADDLE_SPEED = 6.4
RADIUS = 10
SERVE_SPEED = 5
SPEED_STEP = 0.3
MAX_SPEED = 13
WINNING_SCORE = 5
TICK = 1 / 60


def serve(state, direction=None):
    angle = random.uniform(0.15, 0.5) * random.choice((-1, 1))
    direction = direction or random.choice((-1, 1))
    state.update(
        ballX=WIDTH / 2, ballY=HEIGHT / 2,
        ballSpeedX=SERVE_SPEED * math.cos(angle) * direction,
        ballSpeedY=SERVE_SPEED * math.sin(angle),
    )


def new_state():
    state = {'player1Y': (HEIGHT - PADDLE_H) / 2, 'player2Y': (HEIGHT - PADDLE_H) / 2, 'score': [0, 0]}
    serve(state)
    return state


def move_paddles(state, directions):
    for number in (1, 2):
        key = f'player{number}Y'
        state[key] = min(HEIGHT - PADDLE_H, max(0, state[key] + directions.get(number, 0) * PADDLE_SPEED))


def step(state, directions):
    """Advances one tick. Returns the number of the player who scored, or None."""
    move_paddles(state, directions)
    x = state['ballX'] + state['ballSpeedX']
    y = state['ballY'] + state['ballSpeedY']

    if y < RADIUS:
        y, state['ballSpeedY'] = RADIUS, abs(state['ballSpeedY'])
    elif y > HEIGHT - RADIUS:
        y, state['ballSpeedY'] = HEIGHT - RADIUS, -abs(state['ballSpeedY'])

    left = state['ballSpeedX'] < 0
    paddle_y = state['player1Y'] if left else state['player2Y']
    front = PADDLE_MARGIN + PADDLE_W if left else WIDTH - PADDLE_MARGIN - PADDLE_W
    reached = (front - PADDLE_W <= x + RADIUS and x - RADIUS <= front) if left \
        else (front <= x + RADIUS and x - RADIUS <= front + PADDLE_W)
    if reached and paddle_y - RADIUS <= y <= paddle_y + PADDLE_H + RADIUS:
        offset = max(-1, min(1, (y - paddle_y - PADDLE_H / 2) / (PADDLE_H / 2)))
        speed = min(MAX_SPEED, math.hypot(state['ballSpeedX'], state['ballSpeedY']) + SPEED_STEP)
        angle = offset * math.pi / 4
        state['ballSpeedX'] = speed * math.cos(angle) * (1 if left else -1)
        state['ballSpeedY'] = speed * math.sin(angle)
        x = front + RADIUS if left else front - RADIUS

    state['ballX'], state['ballY'] = x, y
    if x < -RADIUS or x > WIDTH + RADIUS:
        scorer = 2 if x < 0 else 1
        state['score'][scorer - 1] += 1
        serve(state, 1 if scorer == 1 else -1)
        return scorer
    return None
