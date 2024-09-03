import pygame
import random
import sys
import time

# Initialize Pygame
pygame.init()

# Set up the game window
width = 800
height = 600
window = pygame.display.set_mode((width, height))
pygame.display.set_caption("Snake Game")

# Colors
BLACK = (0, 0, 0)
WHITE = (255, 255, 255)
RED = (255, 0, 0)
DARK_GREEN = (0, 100, 0)
LIGHT_GREEN = (144, 238, 144)
BLUE = (0, 0, 255)
GRAY = (128, 128, 128)
ORANGE = (255, 165, 0)

# Game area
margin = 40
game_width = width - 2 * margin
game_height = height - 2 * margin

# Snake properties
snake_block = 20
snake_speed = 15

# Initialize fonts
title_font = pygame.font.Font(None, 80)
menu_font = pygame.font.Font(None, 50)
game_font = pygame.font.Font(None, 30)

# Global variables
high_score = 0
current_score = 0

def draw_snake(snake_list):
    for i, block in enumerate(snake_list):
        if i == len(snake_list) - 1:  # It's the head
            pygame.draw.circle(window, DARK_GREEN, (block[0] + snake_block // 2, block[1] + snake_block // 2), snake_block // 2)
        else:
            pygame.draw.circle(window, LIGHT_GREEN, (block[0] + snake_block // 2, block[1] + snake_block // 2), snake_block // 2)

def display_score():
    score_text = game_font.render(f"Score: {current_score}", True, WHITE)
    high_score_text = game_font.render(f"High Score: {high_score}", True, WHITE)
    window.blit(score_text, [margin, 10])
    window.blit(high_score_text, [width - margin - high_score_text.get_width(), 10])

def game_over_screen():
    window.fill(BLACK)
    game_over_text = title_font.render("Game Over!", True, WHITE)
    score_text = menu_font.render(f"Your Score: {current_score}", True, WHITE)
    high_score_text = menu_font.render(f"High Score: {high_score}", True, WHITE)
    retry_text = menu_font.render("Press Any Key to Continue", True, WHITE)
    window.blit(game_over_text, [width // 4, height // 6])
    window.blit(score_text, [width // 3, height // 3])
    window.blit(high_score_text, [width // 3, height // 2])
    window.blit(retry_text, [width // 6, 2 * height // 3])
    pygame.display.update()
    
    waiting = True
    while waiting:
        for event in pygame.event.get():
            if event.type == pygame.QUIT:
                pygame.quit()
                sys.exit()
            if event.type == pygame.KEYDOWN:
                waiting = False

def main_menu(game_in_progress=False):
    global high_score
    menu = True
    selected = 0
    options = ["Continue", "New Game", "Difficulty", "Quit"] if game_in_progress else ["New Game", "Difficulty", "Quit"]
    
    while menu:
        window.fill(BLACK)
        title_text = title_font.render("Snake Game", True, LIGHT_GREEN)
        window.blit(title_text, [width // 4, height // 8])
        
        for i, option in enumerate(options):
            color = RED if i == selected else WHITE
            text = menu_font.render(option, True, color)
            window.blit(text, [width // 3, height // 3 + i * 70])
        
        high_score_text = menu_font.render(f"High Score: {high_score}", True, WHITE)
        window.blit(high_score_text, [width // 3, height - 70])
        
        pygame.display.update()
        
        for event in pygame.event.get():
            if event.type == pygame.QUIT:
                pygame.quit()
                sys.exit()
            if event.type == pygame.KEYDOWN:
                if event.key == pygame.K_UP:
                    selected = (selected - 1) % len(options)
                elif event.key == pygame.K_DOWN:
                    selected = (selected + 1) % len(options)
                elif event.key == pygame.K_RETURN:
                    if game_in_progress:
                        if selected == 0:  # Continue
                            return 'continue'
                        elif selected == 1:  # New Game
                            return 'new_game'
                        elif selected == 2:  # Difficulty
                            return 'difficulty'
                        elif selected == 3:  # Quit
                            pygame.quit()
                            sys.exit()
                    else:
                        if selected == 0:  # New Game
                            return 'new_game'
                        elif selected == 1:  # Difficulty
                            return 'difficulty'
                        elif selected == 2:  # Quit
                            pygame.quit()
                            sys.exit()

def difficulty_menu():
    difficulties = ["Easy", "Medium", "Hard"]
    selected = 0
    
    while True:
        window.fill(BLACK)
        title_text = title_font.render("Select Difficulty", True, LIGHT_GREEN)
        window.blit(title_text, [width // 4, height // 8])
        
        for i, diff in enumerate(difficulties):
            color = RED if i == selected else WHITE
            text = menu_font.render(diff, True, color)
            window.blit(text, [width // 3, height // 3 + i * 70])
        
        pygame.display.update()
        
        for event in pygame.event.get():
            if event.type == pygame.QUIT:
                pygame.quit()
                sys.exit()
            if event.type == pygame.KEYDOWN:
                if event.key == pygame.K_UP:
                    selected = (selected - 1) % len(difficulties)
                elif event.key == pygame.K_DOWN:
                    selected = (selected + 1) % len(difficulties)
                elif event.key == pygame.K_RETURN:
                    return 10 + selected * 10  # Easy: 10, Medium: 20, Hard: 30

def game_loop(snake_speed):
    global current_score, high_score
    
    game_over = False
    game_close = False

    x1 = width // 2
    y1 = height // 2

    x1_change = snake_block
    y1_change = 0

    snake_list = []
    length_of_snake = 1

    foodx = round(random.randrange(margin, width - margin - snake_block) / snake_block) * snake_block
    foody = round(random.randrange(margin, height - margin - snake_block) / snake_block) * snake_block

    clock = pygame.time.Clock()
    
    next_direction = "RIGHT"

    # Orange fruit variables
    orange_fruit_active = False
    orange_fruit_timer = 0
    orange_fruitx = 0
    orange_fruity = 0
    apples_eaten = 0
    orange_fruit_spawn_count = 5
    orange_fruit_duration = 5  # seconds

    while not game_over:
        if game_close:
            current_score = length_of_snake - 1
            if current_score > high_score:
                high_score = current_score
            game_over_screen()
            return 'menu'

        for event in pygame.event.get():
            if event.type == pygame.QUIT:
                game_over = True
            if event.type == pygame.KEYDOWN:
                if event.key == pygame.K_LEFT and next_direction != "RIGHT":
                    next_direction = "LEFT"
                elif event.key == pygame.K_RIGHT and next_direction != "LEFT":
                    next_direction = "RIGHT"
                elif event.key == pygame.K_UP and next_direction != "DOWN":
                    next_direction = "UP"
                elif event.key == pygame.K_DOWN and next_direction != "UP":
                    next_direction = "DOWN"
                elif event.key == pygame.K_p:
                    return 'menu'

        if next_direction == "LEFT":
            x1_change = -snake_block
            y1_change = 0
        elif next_direction == "RIGHT":
            x1_change = snake_block
            y1_change = 0
        elif next_direction == "UP":
            y1_change = -snake_block
            x1_change = 0
        elif next_direction == "DOWN":
            y1_change = snake_block
            x1_change = 0

        x1 += x1_change
        y1 += y1_change

        # Check for out of bounds
        if x1 < margin or x1 >= width - margin or y1 < margin or y1 >= height - margin:
            game_close = True

        window.fill(BLACK)
        # Draw wall
        pygame.draw.rect(window, GRAY, [margin, margin, game_width, game_height], 2)
        
        # Draw food
        pygame.draw.circle(window, RED, (foodx + snake_block // 2, foody + snake_block // 2), snake_block // 2)
        
        snake_head = [x1, y1]
        snake_list.append(snake_head)

        if len(snake_list) > length_of_snake:
            del snake_list[0]

        for segment in snake_list[:-1]:
            if segment == snake_head:
                game_close = True

        draw_snake(snake_list)
        current_score = length_of_snake - 1
        display_score()

        # Orange fruit logic
        if apples_eaten == orange_fruit_spawn_count and not orange_fruit_active:
            orange_fruit_active = True
            orange_fruit_timer = time.time()
            orange_fruitx = round(random.randrange(margin, width - margin - snake_block) / snake_block) * snake_block
            orange_fruity = round(random.randrange(margin, height - margin - snake_block) / snake_block) * snake_block
            apples_eaten = 0

        if orange_fruit_active:
            pygame.draw.circle(window, ORANGE, (orange_fruitx + snake_block // 2, orange_fruity + snake_block // 2), snake_block // 2)
            elapsed_time = time.time() - orange_fruit_timer
            remaining_time = max(0, orange_fruit_duration - elapsed_time)
            
            # Draw timer bar
            bar_width = 200
            bar_height = 20
            bar_x = width - margin - bar_width
            bar_y = height - margin + 10
            pygame.draw.rect(window, WHITE, [bar_x, bar_y, bar_width, bar_height], 2)
            remaining_width = int((remaining_time / orange_fruit_duration) * bar_width)
            pygame.draw.rect(window, ORANGE, [bar_x, bar_y, remaining_width, bar_height])
            
            timer_text = game_font.render("Orange Timer", True, WHITE)
            window.blit(timer_text, [bar_x, bar_y - 25])

            if remaining_time <= 0:
                orange_fruit_active = False

            # Check if snake ate the orange fruit
            if x1 == orange_fruitx and y1 == orange_fruity:
                length_of_snake += 5
                current_score += 5
                orange_fruit_active = False

        pygame.display.update()

        if x1 == foodx and y1 == foody:
            foodx = round(random.randrange(margin, width - margin - snake_block) / snake_block) * snake_block
            foody = round(random.randrange(margin, height - margin - snake_block) / snake_block) * snake_block
            length_of_snake += 1
            apples_eaten += 1

        clock.tick(snake_speed)

    return 'quit'

def main():
    snake_speed = 15
    game_in_progress = False
    
    while True:
        choice = main_menu(game_in_progress)
        if choice == 'new_game':
            snake_speed = difficulty_menu()
            game_in_progress = True
            result = game_loop(snake_speed)
        elif choice == 'continue':
            result = game_loop(snake_speed)
        elif choice == 'difficulty':
            snake_speed = difficulty_menu()
        elif choice == 'menu':
            game_in_progress = True
            continue
        
        if result == 'quit':
            break

    pygame.quit()
    sys.exit()

if __name__ == "__main__":
    main()