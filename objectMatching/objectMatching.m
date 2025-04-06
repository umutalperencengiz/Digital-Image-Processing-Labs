%% part1
apple = imread("Models\apple.gif");
bell = imread("Models\bell.gif");
hammer = imread("Models\hammer.gif");

w = [circularity(apple) circularity(bell) circularity(hammer)];


%% part2

figure;

for i = 1:18
    query = imread(['Queries\image', num2str(i), '.gif']);
    
  
    query_circularity = circularity(query);

    % Find the closest element in the vector w calculated in the previous task
    [M, I] = min(abs(w - query_circularity));
    subplot(3, 6, i);
    imshow(query);
    subtitle_str = '';
    if I == 1
        subtitle_str = 'Apple';
    elseif I == 2
        subtitle_str = 'Bell';
    elseif I == 3
        subtitle_str = 'Hammer';
    end
    subtitle(subtitle_str);
    title(['Class: ', subtitle_str]);

   
end
sgtitle('Object Recognition Results');
