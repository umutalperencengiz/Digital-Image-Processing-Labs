function Rc = circularity(A)
     grayImage = logical(A);
     
     area = sum(grayImage(:));
     edgeImage = edge(grayImage);
    [rows, cols] = find(edgeImage);
    numContourPoints = length(rows);

     L = 0;

    % Find the maximum distance over all pairs of pixels
    for i = 1:numContourPoints
        for j = i+1:numContourPoints
            distance = sqrt((rows(i) - rows(j))^2 + (cols(i) - cols(j))^2);
            L = max(L, distance);
        end
    end


     Rc= 2* (sqrt(area) / L*sqrt(pi));
 
