// Состояние игры
let currentPlayer = 'white'; // Белые ходят первыми
let board = [];
let selectedChecker = null;
let mandatoryJumps = []; // Обязательные удары

document.addEventListener('DOMContentLoaded', () => {
    createBoard();
    updateStatus();
});

// Создание доски и начальной позиции
function createBoard() {
    const boardContainer = document.querySelector('.board-container');
    boardContainer.innerHTML = '';
    
    // Создаем пустую доску 8x8
    board = [];
    
    for (let row = 0; row < 8; row++) {
        board[row] = [];
        const rowDiv = document.createElement('div');
        rowDiv.className = 'row';
        
        for (let col = 0; col < 8; col++) {
            const cell = document.createElement('div');
            cell.className = 'cell';
            
            // Цвет клетки
            if ((row + col) % 2 === 0) {
                cell.classList.add('light');
            } else {
                cell.classList.add('dark');
            }
            
            cell.dataset.row = row;
            cell.dataset.col = col;
            
            // Расставляем шашки (только на темных клетках)
            if ((row + col) % 2 !== 0) {
                if (row < 3) {
                    // Черные шашки сверху
                    board[row][col] = { color: 'black', isKing: false };
                    addChecker(cell, 'black', false);
                } else if (row > 4) {
                    // Белые шашки снизу
                    board[row][col] = { color: 'white', isKing: false };
                    addChecker(cell, 'white', false);
                } else {
                    board[row][col] = null;
                }
            } else {
                board[row][col] = null;
            }
            
            // Добавляем обработчик клика
            cell.addEventListener('click', handleCellClick);
            
            rowDiv.appendChild(cell);
        }
        
        boardContainer.appendChild(rowDiv);
    }
}

// Добавление шашки на клетку
function addChecker(cell, color, isKing) {
    const checker = document.createElement('div');
    checker.className = `checker ${color}`;
    if (isKing) {
        checker.classList.add('king');
    }
    cell.appendChild(checker);
}

// Обработка клика по клетке
function handleCellClick(e) {
    const cell = e.currentTarget;
    const row = parseInt(cell.dataset.row);
    const col = parseInt(cell.dataset.col);
    
    // Если выбрана шашка
    if (selectedChecker) {
        // Пробуем сделать ход
        if (makeMove(selectedChecker.row, selectedChecker.col, row, col)) {
            clearSelection();
            // Переключаем игрока
            currentPlayer = currentPlayer === 'white' ? 'black' : 'white';
            updateStatus();
            checkForMandatoryJumps();
        } else {
            // Если ход невозможен, снимаем выделение
            clearSelection();
        }
    }
    // Если кликнули на шашку текущего игрока
    else if (board[row][col] && board[row][col].color === currentPlayer) {
        selectChecker(row, col);
    }
}

// Выбор шашки
function selectChecker(row, col) {
    clearSelection();
    
    selectedChecker = { row, col };
    const cell = document.querySelector(`[data-row="${row}"][data-col="${col}"]`);
    cell.classList.add('selected');
    
    // Подсвечиваем возможные ходы
    highlightMoves(row, col);
}

// Очистка выделения
function clearSelection() {
    if (selectedChecker) {
        const oldCell = document.querySelector(`[data-row="${selectedChecker.row}"][data-col="${selectedChecker.col}"]`);
        if (oldCell) {
            oldCell.classList.remove('selected');
        }
    }
    
    // Убираем подсветку всех ходов
    document.querySelectorAll('.cell').forEach(cell => {
        cell.classList.remove('possible-move', 'possible-jump');
    });
    
    selectedChecker = null;
}

// Подсветка возможных ходов
function highlightMoves(row, col) {
    const moves = getValidMoves(row, col);
    
    moves.forEach(move => {
        const cell = document.querySelector(`[data-row="${move.row}"][data-col="${move.col}"]`);
        if (move.isJump) {
            cell.classList.add('possible-jump');
        } else {
            cell.classList.add('possible-move');
        }
    });
}

// Получение всех возможных ходов для шашки
function getValidMoves(row, col) {
    const checker = board[row][col];
    if (!checker) return [];
    
    const moves = [];
    const directions = [];
    
    // Направления зависят от цвета и дамки
    if (checker.color === 'white' || checker.isKing) {
        directions.push({ rowDir: -1, colDir: -1 }); // вверх-влево
        directions.push({ rowDir: -1, colDir: 1 });  // вверх-вправо
    }
    if (checker.color === 'black' || checker.isKing) {
        directions.push({ rowDir: 1, colDir: -1 });  // вниз-влево
        directions.push({ rowDir: 1, colDir: 1 });   // вниз-вправо
    }
    
    // Проверяем каждый направление
    directions.forEach(dir => {
        // Проверка простого хода
        const newRow = row + dir.rowDir;
        const newCol = col + dir.colDir;
        
        if (newRow >= 0 && newRow < 8 && newCol >= 0 && newCol < 8) {
            if (!board[newRow][newCol]) {
                moves.push({ row: newRow, col: newCol, isJump: false });
            }
        }
        
        // Проверка удара (прыжка)
        const jumpRow = row + dir.rowDir * 2;
        const jumpCol = col + dir.colDir * 2;
        const midRow = row + dir.rowDir;
        const midCol = col + dir.colDir;
        
        if (jumpRow >= 0 && jumpRow < 8 && jumpCol >= 0 && jumpCol < 8) {
            if (board[midRow][midCol] && 
                board[midRow][midCol].color !== checker.color &&
                !board[jumpRow][jumpCol]) {
                moves.push({ row: jumpRow, col: jumpCol, isJump: true });
            }
        }
    });
    
    return moves;
}

// Попытка сделать ход
function makeMove(fromRow, fromCol, toRow, toCol) {
    const checker = board[fromRow][fromCol];
    if (!checker) return false;
    
    const moves = getValidMoves(fromRow, fromCol);
    const move = moves.find(m => m.row === toRow && m.col === toCol);
    
    if (!move) return false;
    
    // Если есть обязательные удары, проверяем что это удар
    if (mandatoryJumps.length > 0) {
        if (!move.isJump) return false;
        
        // Проверяем, что это именно та шашка, которая должна бить
        const canJump = mandatoryJumps.some(j => j.row === fromRow && j.col === fromCol);
        if (!canJump) return false;
    }
    
    // Выполняем ход
    const midRow = (fromRow + toRow) / 2;
    const midCol = (fromCol + toCol) / 2;
    
    // Если это удар, убираем съеденную шашку
    if (move.isJump) {
        board[midRow][midCol] = null;
        const midCell = document.querySelector(`[data-row="${midRow}"][data-col="${midCol}"]`);
        midCell.innerHTML = '';
    }
    
    // Перемещаем шашку
    board[toRow][toCol] = checker;
    board[fromRow][fromCol] = null;
    
    // Обновляем отображение
    updateBoard();
    
    // Проверяем на дамку
    if ((checker.color === 'white' && toRow === 0) || 
        (checker.color === 'black' && toRow === 7)) {
        checker.isKing = true;
        const newCell = document.querySelector(`[data-row="${toRow}"][data-col="${toCol}"]`);
        newCell.innerHTML = '';
        addChecker(newCell, checker.color, true);
    }
    
    return true;
}

// Обновление всей доски
function updateBoard() {
    for (let row = 0; row < 8; row++) {
        for (let col = 0; col < 8; col++) {
            const cell = document.querySelector(`[data-row="${row}"][data-col="${col}"]`);
            cell.innerHTML = '';
            
            if (board[row][col]) {
                const checker = board[row][col];
                addChecker(cell, checker.color, checker.isKing);
            }
        }
    }
}

// Проверка на обязательные удары
function checkForMandatoryJumps() {
    mandatoryJumps = [];
    
    for (let row = 0; row < 8; row++) {
        for (let col = 0; col < 8; col++) {
            const checker = board[row][col];
            if (checker && checker.color === currentPlayer) {
                const moves = getValidMoves(row, col);
                const jumps = moves.filter(m => m.isJump);
                if (jumps.length > 0) {
                    mandatoryJumps.push({ row, col });
                }
            }
        }
    }
    
    // Подсвечиваем шашки, которые обязаны бить
    document.querySelectorAll('.cell').forEach(cell => {
        cell.classList.remove('must-jump');
    });
    
    mandatoryJumps.forEach(pos => {
        const cell = document.querySelector(`[data-row="${pos.row}"][data-col="${pos.col}"]`);
        cell.classList.add('must-jump');
    });
}

// Обновление статуса игры
function updateStatus() {
    const statusElement = document.getElementById('current-player');
    statusElement.textContent = currentPlayer === 'white' ? 'Белые' : 'Черные';
}

// Добавляем стили
const style = document.createElement('style');
style.textContent = `
    .cell.selected {
        outline: 4px solid #4CAF50;
        outline-offset: -2px;
    }
    
    .cell.possible-move {
        background-color: rgba(76, 175, 80, 0.3) !important;
        cursor: pointer;
    }
    
    .cell.possible-jump {
        background-color: rgba(255, 152, 0, 0.5) !important;
        cursor: pointer;
    }
    
    .cell.must-jump {
        outline: 4px solid #f44336;
        outline-offset: -2px;
        animation: pulse 1s infinite;
    }
    
    @keyframes pulse {
        0% { outline-color: #f44336; }
        50% { outline-color: #ff9800; }
        100% { outline-color: #f44336; }
    }
    
    .checker.king {
        position: relative;
    }
    
    .checker.king::after {
        content: "👑";
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        font-size: 20px;
        color: gold;
        text-shadow: 0 0 5px rgba(0,0,0,0.5);
    }
    
    .checker {
        cursor: pointer;
        transition: transform 0.2s;
    }
    
    .checker:hover {
        transform: scale(1.1);
    }
`;
document.head.appendChild(style);